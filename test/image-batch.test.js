// 出图批处理：补图只画缺的，不要把已有的 250 张全部重画。
// 用本地假生图服务统计真实请求数，不碰模型。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'

async function hasTool(bin) {
  try {
    await run(bin, ['-version'], { timeout: 15_000 })
    return true
  } catch {
    return false
  }
}

let ffmpegReady
async function requireFfmpeg(t) {
  ffmpegReady ??= hasTool(FFMPEG)
  if (await ffmpegReady) return true
  t.skip('本机没有 ffmpeg，跳过真机夹具')
  return false
}

async function makePng() {
  // 私有临时目录：固定文件名会互相踩，残留的固定名还可能被预先放好的符号链接利用
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-fixture-'))
  try {
    const file = join(dir, 'fixture.png')
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
      '-i', 'color=c=0x445566:s=1152x2048:d=1', '-frames:v', '1', file])
    return (await readFile(file)).toString('base64')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function mountHost({ itemId, segments, settings = {}, anchors = [], fake }) {
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  let home = null
  let server = null
  try {
    home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-image-batch-'))
    process.env.HOME = home
    process.env.DSH_HOME = home
    const root = join(home, 'sound-picture-desk')
    const project = join(root, 'projects', itemId)
    await mkdir(join(project, 'images'), { recursive: true })
    await mkdir(join(project, 'work'), { recursive: true })
    const now = new Date().toISOString()
    await writeFile(join(root, 'state.json'), JSON.stringify({
      version: 1,
      settings: {},
      items: [{
        id: itemId,
        title: '批量出图测试',
        topic: '测试',
        createdAt: now,
        updatedAt: now,
        log: [],
        settings: { shotMode: 'sentence', imageModel: 'fake', imageWidth: 1152, imageHeight: 2048, ...settings },
        anchors,
        segments,
      }],
    }))
    const host = await import('../src/host.js')
    let handler = null
    const webServer = { register: entry => { handler = entry.handler; return () => {} } }
    const connection = { requestRejection: () => 0 }
    const ctx = {
      webServer,
      connection,
      get: name => (name === 'webServer' ? webServer : name === 'connection' ? connection : null),
      effect: fn => {
        const dispose = fn()
        return () => { try { dispose?.() } catch {} }
      },
    }
    host.default.apply(ctx)
    assert.ok(handler)
    server = createServer((req, res) => handler(req, res))
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    const base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
    return {
      home, project, base,
      async cleanup() {
        await new Promise(resolve => server.close(resolve))
        await new Promise(resolve => fake.close(resolve))
        process.env.HOME = saved.HOME
        process.env.DSH_HOME = saved.DSH_HOME
        await rm(home, { recursive: true, force: true })
      },
    }
  } catch (err) {
    // 建宿主失败也要收掉已监听的假服务和临时目录，否则 node --test 会因活动句柄挂住
    if (server) await new Promise(resolve => server.close(resolve))
    await new Promise(resolve => fake.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    if (home) await rm(home, { recursive: true, force: true })
    throw err
  }
}

function fakeImageServer(b64, { delayMs = 0, failFirst = 0 } = {}) {
  const stats = { requests: 0, active: 0, maxActive: 0, failures: 0, bodies: [] }
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', async () => {
      if (!req.url.includes('/images/generations')) {
        res.statusCode = 404
        res.end('{}')
        return
      }
      stats.requests += 1
      try { stats.bodies.push(JSON.parse(body)) } catch { stats.bodies.push(null) }
      if (failFirst > 0 && stats.failures < failFirst) {
        stats.failures += 1
        res.statusCode = 500
        res.end(JSON.stringify({ error: { message: 'temporary failure' } }))
        return
      }
      stats.active += 1
      stats.maxActive = Math.max(stats.maxActive, stats.active)
      if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs))
      stats.active -= 1
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ data: [{ b64_json: b64 }] }))
    })
  })
  return { server, stats }
}

function shot(n, k, overrides = {}) {
  return {
    id: `shot_${n}_${k}`,
    idx: k - 1,
    text: `第${n}段第${k}句。`,
    // 一句一镜出图前会做硬质检，测试也要用合格的结构化提示词
    prompt: `Frame: 中景\nSubject: 第${n}段第${k}句人物\nEnvironment: 土屋\nLight: 窗光`,
    imagePath: null,
    ...overrides,
  }
}

async function runImageBatch({ itemId, segments, settings, fake }) {
  const host = await mountHost({ itemId, segments, settings, fake: { close: fake.server.close.bind(fake.server) } })
  try {
    const started = await fetch(host.base + '/image', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: itemId }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    const state = JSON.parse(await readFile(join(host.home, 'sound-picture-desk', 'state.json'), 'utf8'))
    return { result, state }
  } finally {
    await host.cleanup()
  }
}

test('出图按 2 路以上并发，不再一张一张排队', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64, { delayMs: 120 })
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_batch_concurrent'
  const segments = [1, 2, 3].map(n => ({
    id: `seg_${n}`,
    idx: n - 1,
    text: `第${n}段第一句。第${n}段第二句。`,
    imagePrompt: '',
    shots: [shot(n, 1), shot(n, 2)],
  }))
  const { result } = await runImageBatch({ itemId, segments, settings: { imageEndpoint: endpoint }, fake })
  assert.equal(result.ok, true, result.error)
  assert.ok(fake.stats.maxActive >= 2, `应该并发出图，实际最大并发 ${fake.stats.maxActive}`)
  assert.equal(fake.stats.requests, 6)
})

test('单张出图临时失败会自动重试，不拖垮整批', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64, { failFirst: 1 })
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_batch_retry'
  const segments = [1, 2].map(n => ({
    id: `seg_${n}`,
    idx: n - 1,
    text: `第${n}段第一句。`,
    imagePrompt: '',
    shots: [shot(n, 1)],
  }))
  const { result, state } = await runImageBatch({ itemId, segments, settings: { imageEndpoint: endpoint }, fake })
  assert.equal(result.ok, true, result.error)
  assert.equal(fake.stats.failures, 1)
  assert.equal(fake.stats.requests, 3, '1 次失败 + 成功 2 张')
  for (const seg of state.items[0].segments) {
    assert.ok(seg.shots[0].imagePath, '重试后每张都应该有图')
  }
})

test('全部重出图会覆盖已有分镜', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_batch_force'
  const segments = [1].map(n => ({
    id: `seg_${n}`,
    idx: n - 1,
    text: `第${n}段第一句。第${n}段第二句。`,
    imagePrompt: '',
    shots: [
      shot(n, 1, { imagePath: 'images/s001-1.png' }),
      shot(n, 2, { imagePath: 'images/s001-2.png' }),
    ],
  }))
  const host = await mountHost({ itemId, segments, settings: { imageEndpoint: endpoint }, fake: { close: fake.server.close.bind(fake.server) } })
  try {
    const started = await fetch(host.base + '/image', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: itemId, force: true }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    assert.equal(result.ok, true, result.error)
    assert.equal(fake.stats.requests, 2, 'force 应该重画已有的 2 张')
  } finally {
    await host.cleanup()
  }
})

test('单句重出遇到临时失败也会重试', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64, { failFirst: 1 })
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_one_retry'
  const segments = [{
    id: 'seg_1',
    idx: 0,
    text: '第1段第一句。',
    imagePrompt: '',
    shots: [shot(1, 1)],
  }]
  const host = await mountHost({ itemId, segments, settings: { imageEndpoint: endpoint }, fake: { close: fake.server.close.bind(fake.server) } })
  try {
    const started = await fetch(host.base + '/image/shot', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: itemId, segId: 'seg_1', shotId: 'shot_1_1' }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    assert.equal(result.ok, true, result.error)
    assert.equal(fake.stats.requests, 2, '1 次失败 + 1 次重试')
    const state = JSON.parse(await readFile(join(host.home, 'sound-picture-desk', 'state.json'), 'utf8'))
    assert.equal(state.items[0].segments[0].shots[0].imagePath, 'images/s001-1.png')
  } finally {
    await host.cleanup()
  }
})

test('补图只画缺的：已有的分镜不重新请求', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_batch_missing'
  const segments = [1, 2].map(n => ({
    id: `seg_${n}`,
    idx: n - 1,
    text: `第${n}段第一句。第${n}段第二句。`,
    imagePrompt: '',
    shots: [
      shot(n, 1, n === 1 ? { imagePath: 'images/s001-1.png' } : {}),
      shot(n, 2),
    ],
  }))
  const host = await mountHost({ itemId, segments, settings: { imageEndpoint: endpoint }, fake: { close: fake.server.close.bind(fake.server) } })
  try {
    const started = await fetch(host.base + '/image', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: itemId }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    assert.equal(result.ok, true, result.error)

    assert.equal(fake.stats.requests, 3, '4 张里已有 1 张，只该请求 3 张')
    const state = JSON.parse(await readFile(join(host.home, 'sound-picture-desk', 'state.json'), 'utf8'))
    const segs = state.items[0].segments
    assert.equal(segs[0].shots[0].imagePath, 'images/s001-1.png', '已有的图不能被覆盖')
    for (const [i, seg] of segs.entries()) {
      for (const [k, row] of seg.shots.entries()) {
        if (i === 0 && k === 0) continue
        assert.match(row.imagePath, new RegExp(`^images/s00${i + 1}-${k + 1}\\.png$`))
      }
    }
  } finally {
    await host.cleanup()
  }
})

test('单句重出按用户改过的提示词生成，并把新提示词写回这一句', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_one_prompt'
  const segments = [{
    id: 'seg_1',
    idx: 0,
    text: '第1段第一句。',
    imagePrompt: '',
    shots: [shot(1, 1, { imagePath: 'images/s001-1.png' })],
  }]
  const host = await mountHost({ itemId, segments, settings: { imageEndpoint: endpoint }, fake: { close: fake.server.close.bind(fake.server) } })
  try {
    // UI 的「提示词」编辑器走的就是这条请求：prompt 覆盖原提示词
    const started = await fetch(host.base + '/image/shot', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: itemId, segId: 'seg_1', shotId: 'shot_1_1', prompt: '雪夜孤城，城墙下只有一盏灯' }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    assert.equal(result.ok, true, result.error)

    assert.equal(fake.stats.requests, 1)
    assert.match(fake.stats.bodies[0].prompt, /雪夜孤城，城墙下只有一盏灯/)
    const state = JSON.parse(await readFile(join(host.home, 'sound-picture-desk', 'state.json'), 'utf8'))
    const saved = state.items[0].segments[0].shots[0]
    assert.equal(saved.prompt, '雪夜孤城，城墙下只有一盏灯', '改过的提示词要写回这一句')
    assert.match(saved.lastPrompt, /雪夜孤城/, '要记下这张图实际用的提示词')
    assert.equal(saved.imagePath, 'images/s001-1.png')
  } finally {
    await host.cleanup()
  }
})

test('一句一镜的旁白兜底提示词在出图前被拦住，不会调用生图服务', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_bad_prompt'
  const segments = [{
    id: 'seg_1',
    idx: 0,
    text: '第1段第一句。',
    imagePrompt: '',
    shots: [{
      id: 'shot_1_1', idx: 0, text: '第1段第一句。',
      prompt: '第1段第一句。', imagePath: null,
    }],
  }]
  const { result, state } = await runImageBatch({ itemId, segments, settings: { imageEndpoint: endpoint }, fake })
  assert.equal(result.ok, false)
  assert.match(result.error, /提示词未生成或不可用|补切/)
  assert.equal(fake.stats.requests, 0, '坏提示词不能送去生图')
  assert.equal(state.items[0].segments[0].shots[0].imagePath, null)
})

test('泛称「他」不再把所有人物参考一起塞进 prompt（画面才不会整排站人）', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_anchor_hint'
  const segments = [
    { id: 'seg_1', idx: 0, text: '他站上城楼。', imagePrompt: '', shots: [shot(1, 1, { prompt: 'Frame: 中景\nSubject: 他站在城楼上，望向远处\nEnvironment: 城楼\nLight: 日光' })] },
    { id: 'seg_2', idx: 1, text: '班超站上城楼。', imagePrompt: '', shots: [shot(2, 1, { prompt: 'Frame: 中景\nSubject: 班超站在城楼上，手握刀柄\nEnvironment: 城楼\nLight: 日光' })] },
  ]
  const anchors = [
    { id: 'anc_ban', name: '班超', kind: 'person', desc: '班超的独特长相-SKIN-BAN', approved: 'anchors/ban.png', keywords: [] },
    { id: 'anc_dou', name: '窦固', kind: 'person', desc: '窦固的独特长相-SKIN-DOU', approved: 'anchors/dou.png', keywords: [] },
  ]
  const host = await mountHost({ itemId, segments, settings: { imageEndpoint: endpoint }, anchors, fake: { close: fake.server.close.bind(fake.server) } })
  try {
    const started = await fetch(host.base + '/image', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: itemId }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    assert.equal(result.ok, true, result.error)

    const byText = new Map(fake.stats.bodies.map(body => [body.prompt.includes('手握刀柄') ? 'named' : 'pronoun', body.prompt]))
    // 只说「他」：不带任何人物长相设定，尤其不能把所有人都塞进来
    assert.doesNotMatch(byText.get('pronoun'), /班超的独特长相|窦固的独特长相/)
    // 点名了班超：只带班超，不带同项目的其他角色
    assert.match(byText.get('named'), /班超的独特长相/)
    assert.doesNotMatch(byText.get('named'), /窦固的独特长相/)
  } finally {
    await host.cleanup()
  }
})

test('锁定画面不会被自动切句重画', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_image_locked_sentence'
  const segments = [
    {
      id: 'seg_1', idx: 0, text: '锁定段第一句。锁定段第二句。',
      imagePrompt: '', imagePath: 'images/s000.png', imageLocked: true, shots: [],
    },
    {
      id: 'seg_2', idx: 1, text: '第二段第一句。',
      imagePrompt: '', shots: [shot(2, 1)],
    },
  ]
  const { result, state } = await runImageBatch({ itemId, segments, settings: { imageEndpoint: endpoint }, fake })
  assert.equal(result.ok, true, result.error)
  const locked = state.items[0].segments[0]
  assert.equal(locked.imagePath, 'images/s000.png', '锁定段的画面引用不能被自动切句作废')
  assert.equal(locked.imageLocked, true, '锁定状态不能被清掉')
  assert.deepEqual(locked.shots, [], '锁定段不该被按句切开')
  assert.equal(fake.stats.requests, 1, '只该补第二段缺的那张图')
  assert.ok(state.items[0].segments[1].shots[0].imagePath)
})

test('段级出图的项目也能出竖版图：图记在段上，任务不炸', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const b64 = await makePng()
  const fake = fakeImageServer(b64)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`
  const itemId = 'bk_vertical_segment'
  // shotMode=segment（默认值）的老项目：横版图落在段上，没有 shots
  const segments = [{
    id: 'seg_1', idx: 0, text: '第 1 段旁白。',
    imagePrompt: '冷蓝雨夜，一个人站在案卷桌前。',
    imagePath: 'images/s001.png', imageAt: 1700000000000, shots: [],
  }]
  const host = await mountHost({
    itemId, segments, settings: { shotMode: 'segment', imageEndpoint: endpoint },
    fake: { close: fake.server.close.bind(fake.server) },
  })
  try {
    const started = await fetch(host.base + '/image/vertical', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: itemId }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(itemId).promise
    assert.equal(result.ok, true, result.error)
    assert.equal(fake.stats.requests, 1)
    const state = JSON.parse(await readFile(join(host.home, 'sound-picture-desk', 'state.json'), 'utf8'))
    const seg = state.items[0].segments[0]
    // 段级项目没有 shots，竖版图必须记回段上：记不上的话过审判据永远说「还缺 1 张」
    assert.equal(seg.verticalImagePath, 'images/v-s001.png')
    assert.ok(!seg.error, '出图成功不能留下失败标记')
  } finally {
    await host.cleanup()
  }
})
