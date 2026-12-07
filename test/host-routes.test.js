// Host HTTP 路由端到端回归：真实进程内起 http server，fake ctx 注册 handler，
// 覆盖媒体文件（sendFile / 中文名 / 路径穿越）、item-raw、readJson 校验与跨站拦截。
// 注意：HTTP 路由的 bug 在单测里调 route() 很难复现（URL 解码、header、流），所以走真请求。
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { cancelTask, startTask } from '../src/jobs.js'

const runNode = promisify(execFile)
const ITEM_ID = 'bk_routes'
const RAW_TEXT = '这是一段原始材料，只应通过 item-raw 返回。'
// 1x1 透明 PNG（合法文件，只用来验证字节原样返回与 content-type 嗅探）
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)
// 另一张 1x1 PNG（不同字节）。候选图用它才能证明 /image/pick 真的把候选复制成了正式图，
// 而不是「原来那张恰好还在、字节也恰好一样」。
const PNG_ALT = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGM4oaEBAALUARkFUI+kAAAAAElFTkSuQmCC',
  'base64',
)
const SAMPLE = Buffer.from('ID3 fake mp3 bytes for 中文名测试')

let home = ''
let server = null
let base = ''
let savedEnv = {}
// 提取参考图要调模型：这两项让测试能控制「模型返回什么」和「慢多久」
let llmReply = 'anchors'
let llmText = ''
let llmQueue = []
let llmDelayMs = 0

const ANCHOR_REPLY = JSON.stringify({
  anchors: [
    { name: '李世民', kind: 'person', desc: '四十岁，黑甲长须，腰悬横刀' },
    { name: '大殿', kind: 'scene', desc: '木构大殿，烛光从侧面打进来' },
  ],
})

async function probe(url, options) {
  return fetch(base + url, options)
}

function postJson(path, body, headers = {}) {
  return probe(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

/**
 * 等一个后台任务结束，返回 /state 里的 item（含 task 与 anchors）。
 */
async function waitTask(id, timeoutMs = 3000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    const state = await (await probe('/state')).json()
    const item = state.items.find(row => row.id === id)
    if (item?.task && !item.task.running) return item
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  throw new Error('后台任务没有在预期时间内结束')
}

/** 直接改 state.json（测试夹具用）：pretty 输出保证 size 变化，让 Store 的 mtime 缓存失效。 */
async function patchState(mutator) {
  const file = join(home, 'sound-picture-desk', 'state.json')
  const draft = JSON.parse(await readFile(file, 'utf8'))
  mutator(draft)
  await writeFile(file, JSON.stringify(draft, null, 2))
}

/** 起一个挂住的后台任务，返回释放函数；用来模拟「另一个窗口正在跑」的占用窗口。 */
async function holdTask(id) {
  const task = startTask(id, 'render', 1, ({ signal }) => new Promise(resolve => {
    signal.addEventListener('abort', resolve, { once: true })
  }))
  return async () => {
    cancelTask(id)
    await task.promise
  }
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-routes-'))
  savedEnv = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  // 必须在动态 import host.js 之前指到临时目录：store.js 在 Host 启动时按 DSH_HOME/HOME 建目录，
  // 绝不能碰真实用户的 ~/.dsh 和 ~/.story-video。
  process.env.HOME = home
  process.env.DSH_HOME = home

  const root = join(home, 'sound-picture-desk')
  const project = join(root, 'projects', ITEM_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  await mkdir(join(project, 'samples'), { recursive: true })
  await mkdir(join(project, 'candidates'), { recursive: true })
  await mkdir(join(project, 'shots-try'), { recursive: true })
  await writeFile(join(project, 'images', 's001.png'), PNG)
  await writeFile(join(project, 'candidates', 'good.png'), PNG_ALT)
  await writeFile(join(project, 'shots-try', '1-1.png'), PNG_ALT)
  await writeFile(join(project, 'samples', 'voice-白桦.mp3'), SAMPLE)
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: '路由测试项目',
      topic: '测试',
      rawText: RAW_TEXT,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      log: [],
      render: { path: 'renders/video.mp4', secs: 12, at: new Date().toISOString() },
      segments: [{
        id: 'seg_1', idx: 0, text: '第一段', chapter: '第一章', imagePrompt: '画面', audioPath: null, audioSecs: 0, imagePath: 'images/s001.png',
        shots: [{
          id: 'shot_1', idx: 0, text: '第一句。', prompt: '第一句。', promptSource: 'fallback', needsRepair: true,
        }],
      }],
    }],
  }))

  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const fakeLlm = {
    // /state 会列一次可用模型；给个最小实现，别让假 llm 把状态接口打挂
    listProviders: async () => [{ id: 'test', name: 'Test' }],
    listModels: async () => [{ id: 'test-model', name: 'Test Model' }],
    prepareCall: async config => ({
      config,
      stream: async function* () {
        if (llmDelayMs) await new Promise(resolve => setTimeout(resolve, llmDelayMs))
        if (llmReply === 'timeout') {
          throw Object.assign(new Error('模型调用超时'), { name: 'TimeoutError' })
        }
        const text = llmQueue.length ? llmQueue.shift() : (llmText || ANCHOR_REPLY)
        yield { type: 'text-delta', text }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
  }
  const agentDefaultModel = { currentSelection: () => ({ provider: 'test', model: 'test-model' }) }
  const ctx = {
    webServer,
    connection,
    get: name => {
      if (name === 'webServer') return webServer
      if (name === 'connection') return connection
      if (name === 'llm') return fakeLlm
      if (name === 'agentDefaultModel') return agentDefaultModel
      return null
    },
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
  if (!handler) throw new Error('Host 没有注册 /sound-picture-desk 路由')
  server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
})

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve))
  if (home) await rm(home, { recursive: true, force: true })
  for (const key of ['HOME', 'DSH_HOME']) {
    if (savedEnv[key] === undefined) delete process.env[key]
    else process.env[key] = savedEnv[key]
  }
})

test('GET /media 静态图片：200、content-type 正确、字节一致', async () => {
  const res = await probe(`/media/${ITEM_ID}/images/s001.png`)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('content-type'), 'image/png')
  const bytes = Buffer.from(await res.arrayBuffer())
  assert.deepEqual(bytes, PNG)
})

test('GET /media 中文文件名（percent-encoded）：200 且字节一致', async () => {
  const name = encodeURIComponent('voice-白桦.mp3')
  const res = await probe(`/media/${ITEM_ID}/samples/${name}`)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('content-type'), 'audio/mpeg')
  const bytes = Buffer.from(await res.arrayBuffer())
  assert.deepEqual(bytes, SAMPLE)
})

test('GET /media 路径穿越（%2e%2e）：404，读不到 state.json', async () => {
  for (const path of [
    `/media/${ITEM_ID}/images/%2e%2e%2fstate.json`,
    `/media/${ITEM_ID}/images/..%2f..%2fstate.json`,
    `/media/${ITEM_ID}/images/%2e%2e`,
  ]) {
    const res = await probe(path)
    assert.equal(res.status, 404, path)
  }
})

test('POST item-raw：返回 rawText，且 /state 不泄露 rawText', async () => {
  const res = await postJson('/item-raw', { id: ITEM_ID })
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { rawText: RAW_TEXT })

  const stateRes = await probe('/state')
  assert.equal(stateRes.status, 200)
  const state = await stateRes.json()
  const item = state.items.find(row => row.id === ITEM_ID)
  assert.ok(item, '/state 里应该有这个项目')
  assert.equal(Object.prototype.hasOwnProperty.call(item, 'rawText'), false, '/state 不能带 rawText')
  assert.equal(state.secrets.ttsKey, false)
})

test('GET /state：段摘要保留 chapter（派生和章节时间轴都要用）', async () => {
  const state = await (await probe('/state')).json()
  const item = state.items.find(row => row.id === ITEM_ID)
  assert.equal(item.segments[0].chapter, '第一章')
})

test('POST item-raw：项目不存在 → 404', async () => {
  const res = await postJson('/item-raw', { id: 'bk_nope' })
  assert.equal(res.status, 404)
})

test('POST 请求体 null / 数组 → 400（不能变成 500）', async () => {
  for (const body of ['null', '[]', '[1,2]']) {
    const res = await postJson('/settings', body)
    assert.equal(res.status, 400, 'body=' + body)
    const data = await res.json()
    assert.match(data.error, /请求体必须是 JSON 对象/)
  }
})

test('POST 跨站请求（sec-fetch-site: cross-site）→ 403', async () => {
  const res = await postJson('/item-raw', { id: ITEM_ID }, { 'sec-fetch-site': 'cross-site' })
  assert.equal(res.status, 403)
})

test('跨进程锁：另一个窗口持锁时 409 文案区分，cancel 说明本窗口停不了', async () => {
  const lockFile = join(home, 'sound-picture-desk', 'projects', ITEM_ID, '.task.lock')
  await writeFile(lockFile, JSON.stringify({ pid: process.pid, kind: 'render', at: new Date().toISOString() }))
  try {
    // 本进程没有这个任务的句柄（cancelTask 返回 false），但锁文件新鲜 → 是另一个 Host 在跑
    const cancel = await (await postJson('/cancel', { id: ITEM_ID })).json()
    assert.equal(cancel.cancelled, false)
    assert.equal(cancel.lockedByOther, true)
    assert.match(cancel.message, /另一个窗口/)

    const res = await postJson('/cover', { id: ITEM_ID })
    assert.equal(res.status, 409)
    const data = await res.json()
    assert.match(data.error, /另一个窗口正在跑这个任务/)
    // 本窗口没有停止句柄，不能照抄「点停止」那句误导用户
    assert.doesNotMatch(data.error, /点「停止」/)
  } finally {
    await rm(lockFile, { force: true })
  }
})

test('POST anchors/extract：立即返回后台任务，模型慢也不卡请求，完成后写入参考表', async () => {
  llmDelayMs = 160
  try {
    const res = await postJson('/anchors/extract', { id: ITEM_ID })
    assert.equal(res.status, 200)
    const payload = await res.json()
    assert.equal(payload.task.kind, 'anchor-extract')
    assert.equal(payload.task.running, true, '模型还在跑，接口就应该先返回任务')

    const item = await waitTask(ITEM_ID)
    assert.equal(item.task.error, null)
    assert.equal(item.task.done, 1)
    assert.deepEqual(item.anchors.map(row => row.name).sort(), ['大殿', '李世民'])
    assert.ok(item.anchors.every(row => row.source === 'extract' && row.approved === null))
  } finally {
    llmDelayMs = 0
  }
})

test('POST anchors/extract：模型超时会落成任务错误，而不是前端的请求超时', async () => {
  llmReply = 'timeout'
  try {
    const res = await postJson('/anchors/extract', { id: ITEM_ID })
    assert.equal(res.status, 200, '模型超时也要先把任务返回给界面')
    const item = await waitTask(ITEM_ID)
    assert.equal(item.task.running, false)
    assert.match(item.task.error, /提取参考图超时（3 分钟）/)
  } finally {
    llmReply = 'anchors'
  }
})

test('POST shot/prompt：只重写这一句并写回状态', async () => {
  llmText = JSON.stringify({
    segments: [{
      idx: 0,
      prompts: [{
        frame: '中景，平视，主体占画面一半',
        subject: '一个人站在门口，右手推门，门缝里透出光',
        environment: '石墙房间，木桌，一盏灯',
        foreground: '没有',
        light: '左侧窗光，平光暖白',
      }],
    }],
  })
  try {
    const res = await postJson('/shot/prompt', { id: ITEM_ID, segId: 'seg_1', shotId: 'shot_1' })
    const bodyText = await res.text()
    assert.equal(res.status, 200, bodyText)
    const data = JSON.parse(bodyText)
    assert.equal(data.shotId, 'shot_1')
    assert.match(data.prompt, /Frame: 中景/)
    assert.match(data.prompt, /Subject: 一个人站在门口/)

    const state = await (await probe('/state')).json()
    const shot = state.items.find(row => row.id === ITEM_ID).segments[0].shots[0]
    assert.equal(shot.promptSource, 'model')
    assert.equal(shot.needsRepair, false)
    assert.match(shot.prompt, /Environment: 石墙房间/)
  } finally {
    llmText = ''
  }
})

test('POST shot/prompt：找不到句子时 404，不误写别的段', async () => {
  const res = await postJson('/shot/prompt', { id: ITEM_ID, segId: 'seg_1', shotId: 'shot_nope' })
  assert.equal(res.status, 404)
})

test('POST settings：segmentSeconds 超出 12–90 会被夹住', async () => {
  const res = await postJson('/settings', { settings: { segmentSeconds: 300 } })
  assert.equal(res.status, 200)
  const data = await res.json()
  assert.equal(data.settings.segmentSeconds, 90)

  const low = await (await postJson('/settings', { settings: { segmentSeconds: 5 } })).json()
  assert.equal(low.settings.segmentSeconds, 12)
})

test('POST create：同名并发只成功一个，缺省单段时长跟随 20 秒默认', async () => {
  const topic = '并发创建测试题'
  const [one, two] = await Promise.all([
    postJson('/create', { topic, targetMinutes: 6 }),
    postJson('/create', { topic, targetMinutes: 6 }),
  ])
  assert.deepEqual([one.status, two.status].sort(), [200, 409])

  const state = await (await probe('/state')).json()
  const items = state.items.filter(item => item.topic === topic && !item.deletedAt)
  assert.equal(items.length, 1)
  assert.equal(items[0].settings.segmentSeconds, 20)
})

test('POST create：长解说默认不加独立片头，短视频默认加', async () => {
  const long = await postJson('/create', { topic: '长解说片头默认 ' + Date.now(), format: 'long', targetMinutes: 12 })
  assert.equal(long.status, 200)
  const longData = await long.json()
  assert.equal(longData.items[0].settings.intro, 'none')
  assert.equal(longData.items[0].settings.shotMaxSeconds, 4.5)

  const short = await postJson('/create', { topic: '短视频片头默认 ' + Date.now(), format: 'short', targetMinutes: 6 })
  assert.equal(short.status, 200)
  const shortData = await short.json()
  assert.equal(shortData.items[0].settings.intro, 'title')
  assert.equal(shortData.items[0].settings.shotMaxSeconds, 0)
})

test('POST image：锁定画面可跳过重画，并在状态视图和跳过响应里明确体现', async () => {
  const locked = await postJson('/segments', {
    id: ITEM_ID,
    segment: { id: 'seg_1', imageLocked: true },
  })
  assert.equal(locked.status, 200)
  let state = await (await probe('/state')).json()
  let item = state.items.find(row => row.id === ITEM_ID)
  assert.equal(item.segments[0].imageLocked, true)
  assert.equal(item.render?.path, 'renders/video.mp4', '只改锁定状态不能作废成片')

  const image = await postJson('/image', { id: ITEM_ID, only: ['seg_1'] })
  assert.equal(image.status, 200)
  const skipped = await image.json()
  assert.equal(skipped.skipped, true)
  assert.equal(skipped.task, null)
  assert.match(skipped.message, /锁定/)

  const unlocked = await postJson('/segments', {
    id: ITEM_ID,
    segment: { id: 'seg_1', imageLocked: false },
  })
  assert.equal(unlocked.status, 200)
  state = await (await probe('/state')).json()
  item = state.items.find(row => row.id === ITEM_ID)
  assert.equal(item.segments[0].imageLocked, false)

  const changed = await postJson('/segments', {
    id: ITEM_ID,
    segment: { id: 'seg_1', imagePrompt: '换一个真正不同的画面描述' },
  })
  assert.equal(changed.status, 200)
  state = await (await probe('/state')).json()
  item = state.items.find(row => row.id === ITEM_ID)
  assert.equal(item.render, null, '内容真的变了才应作废成片')
})

test('POST image/pick：候选路径不能穿越到项目外，正常候选可以定稿', async () => {
  for (const path of [
    'candidates/../state.json',
    'candidates/../../secrets.json',
    'candidates/../../../../etc/passwd',
    'candidates/sub/good.png',
    'candidates/..\\..\\secrets.json',
  ]) {
    const res = await postJson('/image/pick', { id: ITEM_ID, segId: 'seg_1', path })
    assert.equal(res.status, 400, path)
  }
  // 没被写进 images：原有 PNG 仍是原字节，不是 secrets 的内容
  const still = await probe(`/media/${ITEM_ID}/images/s001.png`)
  assert.deepEqual(Buffer.from(await still.arrayBuffer()), PNG)

  // 定稿前先造出「有锁定、有成片」的状态：这两项默认都是空，只在默认值上断言等于恒真
  const stateFile = join(home, 'sound-picture-desk', 'state.json')
  const draft = JSON.parse(await readFile(stateFile, 'utf8'))
  const draftItem = draft.items.find(row => row.id === ITEM_ID)
  draftItem.render = { path: 'renders/video.mp4', secs: 12, at: new Date().toISOString() }
  draftItem.segments[0].imageLocked = true
  await writeFile(stateFile, JSON.stringify(draft, null, 2))

  const ok = await postJson('/image/pick', { id: ITEM_ID, segId: 'seg_1', path: 'candidates/good.png' })
  assert.equal(ok.status, 200)
  // 候选是不同字节的 PNG：定稿后必须是候选的字节
  const picked = await probe(`/media/${ITEM_ID}/images/s001.png`)
  assert.deepEqual(Buffer.from(await picked.arrayBuffer()), PNG_ALT)

  const after = await (await probe('/state')).json()
  const afterItem = after.items.find(row => row.id === ITEM_ID)
  const seg = afterItem.segments[0]
  assert.equal(seg.imagePath, 'images/s001.png')
  assert.equal(typeof seg.imageAt, 'number', '定稿要写回 imageAt')
  assert.equal(seg.imageLocked, false, '定稿要解除锁定')
  assert.equal(afterItem.render, null, '定稿要作废旧成片')
})

test('POST segments：缺少 segments 数组 / 空数组不会静默清空稿件', async () => {
  const before = await (await probe('/state')).json()
  const count = before.items.find(row => row.id === ITEM_ID).segments.length
  for (const body of [{ id: ITEM_ID }, { id: ITEM_ID, segments: null }, { id: ITEM_ID, segments: [] }]) {
    const res = await postJson('/segments', body)
    assert.equal(res.status, 400)
  }
  const after = await (await probe('/state')).json()
  assert.equal(after.items.find(row => row.id === ITEM_ID).segments.length, count)
})

test('改旁白文字会解除画面锁定，避免补缺图永远跳过这段', async () => {
  const locked = await postJson('/segments', { id: ITEM_ID, segment: { id: 'seg_1', imageLocked: true } })
  assert.equal(locked.status, 200)
  const res = await postJson('/segments', { id: ITEM_ID, segment: { id: 'seg_1', text: '改过之后的旁白' } })
  assert.equal(res.status, 200)
  const state = await (await probe('/state')).json()
  const seg = state.items.find(row => row.id === ITEM_ID).segments[0]
  assert.equal(seg.imagePath, null)
  assert.equal(seg.imageLocked, false, '文字变了，锁必须一并解除')
})

test('POST publish/record：取消标记保留作品链接/备注/数据', async () => {
  const root = join(home, 'sound-picture-desk')
  const project = join(root, 'projects', ITEM_ID)
  const at = '2026-11-20T10:00:00.000Z'
  await writeFile(join(project, 'publish.json'), JSON.stringify({
    schemaVersion: 1,
    targets: ['xiaohongshu'],
    records: [{
      platform: 'xiaohongshu', status: 'published', url: 'https://example.com/a',
      note: '置顶评论', at, metrics: { views: 12 },
    }],
  }))
  const res = await postJson('/publish/record', { id: ITEM_ID, platform: 'xiaohongshu', status: 'pending' })
  assert.equal(res.status, 200)
  const saved = JSON.parse(await readFile(join(project, 'publish.json'), 'utf8'))
  const row = saved.records.find(record => record.platform === 'xiaohongshu')
  assert.ok(row, '取消标记不能删掉整条记录')
  assert.equal(row.status, 'pending')
  assert.equal(row.url, 'https://example.com/a')
  assert.equal(row.note, '置顶评论')
  assert.deepEqual(row.metrics, { views: 12 })
})

test('GET /checks：返回体检结果，缺 id 时 404', async () => {
  const res = await probe(`/checks?id=${ITEM_ID}`)
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.itemId, ITEM_ID)
  assert.equal(typeof body.ok, 'boolean')
  assert.ok(body.version)
  assert.ok(Array.isArray(body.issues))
  // 1 段 3 字 vs 20 秒段长：段长与时长都该被点出来
  assert.ok(body.counts.warn >= 1)
  assert.ok(body.issues.some(row => row.code === 'segment-length'))

  const missing = await probe('/checks?id=bk_not_exist')
  assert.equal(missing.status, 404)
})

test('GET /media：候选图与试切图在白名单内，不再 404', async () => {
  for (const rel of ['candidates/good.png', 'shots-try/1-1.png']) {
    const res = await probe(`/media/${ITEM_ID}/${rel}`)
    assert.equal(res.status, 200, rel)
    assert.equal(res.headers.get('content-type'), 'image/png', rel)
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), PNG_ALT, rel)
  }
})

test('POST image/pick：任务占用时 409，不会和出图抢同一张图', async () => {
  const release = await holdTask(ITEM_ID)
  try {
    const res = await postJson('/image/pick', { id: ITEM_ID, segId: 'seg_1', path: 'candidates/good.png' })
    assert.equal(res.status, 409)
    assert.match((await res.json()).error, /正在跑任务/)
  } finally {
    await release()
  }
})

test('POST export：任务占用时 409；重复导出自动加序号且先落 .part', async () => {
  const id = 'bk_export'
  const project = join(home, 'sound-picture-desk', 'projects', id)
  await mkdir(join(project, 'renders'), { recursive: true })
  await writeFile(join(project, 'renders', 'video.mp4'), 'video-bytes')
  await writeFile(join(project, 'renders', 'video.srt'), 'srt-bytes')
  await patchState(draft => {
    draft.items.push({
      id, title: '导出 项目', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      log: [], segments: [], render: { path: 'renders/video.mp4', srtPath: 'renders/video.srt', secs: 12 },
    })
  })
  const outDir = join(home, 'export-out')

  const release = await holdTask(id)
  try {
    const busy = await postJson('/export', { id, dir: outDir })
    assert.equal(busy.status, 409)
    assert.match((await busy.json()).error, /等任务结束再导出/)
  } finally {
    await release()
  }

  const first = await postJson('/export', { id, dir: outDir })
  assert.equal(first.status, 200)
  const firstBody = await first.json()
  assert.equal(firstBody.video, join(outDir, '导出_项目.mp4'))
  assert.equal(firstBody.srt, join(outDir, '导出_项目.srt'))
  assert.equal(await readFile(firstBody.video, 'utf8'), 'video-bytes')
  assert.equal(await readFile(firstBody.srt, 'utf8'), 'srt-bytes')

  const second = await postJson('/export', { id, dir: outDir })
  assert.equal(second.status, 200)
  const secondBody = await second.json()
  assert.equal(secondBody.video, join(outDir, '导出_项目 (2).mp4'), '不能静默覆盖上一份导出')
  assert.equal(await readFile(firstBody.video, 'utf8'), 'video-bytes', '上一份保持原样')
  assert.equal(await readFile(secondBody.video, 'utf8'), 'video-bytes')
})

test('POST trash-purge：任务占用中的项目跳过，结束后才真删', async () => {
  const id = 'bk_trash_busy'
  const project = join(home, 'sound-picture-desk', 'projects', id)
  await mkdir(project, { recursive: true })
  await writeFile(join(project, 'keep.txt'), 'keep')
  await patchState(draft => {
    draft.items.push({
      id, title: '回收站占用测试', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      log: [], segments: [], deletedAt: new Date(Date.now() - 40 * 86400_000).toISOString(),
    })
  })

  const release = await holdTask(id)
  try {
    const res = await postJson('/trash-purge', { id })
    assert.equal(res.status, 200)
    const data = await res.json()
    assert.deepEqual(data.purged, [])
    assert.deepEqual(data.skipped, [id])
    // /state 视图会隐藏回收站条目，这里直接看 state.json
    const state = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
    assert.ok(state.items.some(row => row.id === id), '占用中的项目不能从状态里删掉')
    assert.equal(await readFile(join(project, 'keep.txt'), 'utf8'), 'keep', '占用中的目录不能删')
  } finally {
    await release()
  }

  const after = await postJson('/trash-purge', { id })
  assert.equal(after.status, 200)
  assert.deepEqual((await after.json()).purged, [id])
  const state = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
  assert.ok(!state.items.some(row => row.id === id))
  await assert.rejects(readFile(join(project, 'keep.txt')))
})

test('purgeExpiredTrash：还原和清理并发时不会按旧快照误删项目', async () => {
  const host = await import('../src/host.js')
  const { Store } = await import('../src/store.js')
  const id = 'bk_purge_restored'
  const project = join(home, 'sound-picture-desk', 'projects', id)
  await mkdir(project, { recursive: true })
  await writeFile(join(project, 'keep.txt'), 'keep')
  await patchState(draft => {
    draft.items.push({
      id, title: '还原并发测试', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      log: [], segments: [], deletedAt: new Date(Date.now() - 40 * 86400_000).toISOString(),
    })
  })

  const store = new Store()
  // 模拟另一个窗口的 restore 正好落在「purge 读完快照」和「purge 拿锁」之间
  const wrapper = {
    read: () => store.read(),
    itemDir: itemId => store.itemDir(itemId),
    mutate: async fn => {
      await store.mutate(draft => {
        const row = draft.items.find(one => one.id === id)
        if (row) delete row.deletedAt
        return null
      })
      return store.mutate(fn)
    },
  }
  const removed = await host.purgeExpiredTrash(wrapper)
  assert.equal(removed, 0)
  const state = await store.read()
  assert.ok(state.items.some(row => row.id === id), '已还原的项目不能被清理掉')
  assert.equal(await readFile(join(project, 'keep.txt'), 'utf8'), 'keep', '已还原的项目目录不能被删')
})

test('崩溃日志同步落盘：进程退出前就写进 crash.log', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-crash-'))
  const hostUrl = new URL('../src/host.js', import.meta.url).href
  const script = `
    const host = await import(${JSON.stringify(hostUrl)})
    host.default.apply({
      webServer: { register: () => () => {} },
      connection: {},
      get: () => null,
      effect: fn => fn(),
    })
    setTimeout(() => { throw new Error('boom-crash-log') }, 10)
  `
  try {
    // 未捕获异常必然非零退出；只要 crash.log 里有内容，就说明写盘赶在默认退出之前
    await assert.rejects(runNode(process.execPath, ['--input-type=module', '-e', script], {
      env: { ...process.env, HOME: dir, DSH_HOME: dir },
      timeout: 20_000,
    }))
    const log = await readFile(join(dir, 'sound-picture-desk', 'crash.log'), 'utf8')
    assert.match(log, /uncaught/)
    assert.match(log, /boom-crash-log/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('POST cover：非法宽高回 400，不把 NaN 交给 ffmpeg', async () => {
  const res = await postJson('/cover', { id: ITEM_ID, width: 'abc' })
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /宽度/)
})

test('未预期异常回 500 通用文案，不把内部路径交给前端', async () => {
  const stateFile = join(home, 'sound-picture-desk', 'state.json')
  const original = await readFile(stateFile, 'utf8')
  await writeFile(stateFile, '{ 这不是 JSON')
  try {
    const res = await probe('/state')
    assert.equal(res.status, 500)
    assert.deepEqual(await res.json(), { error: '服务器内部错误' })
  } finally {
    await writeFile(stateFile, original)
  }
})

test('POST cold-open：旧长解说补出冷开场旁白和按句分镜', async () => {
  const id = 'bk_coldopen'
  await patchState(draft => {
    draft.items.unshift({
      id,
      title: '阿里巴巴',
      topic: '阿里巴巴',
      language: 'zh',
      format: 'long',
      targetMinutes: 12,
      settings: {
        format: 'long', structure: 'thesis', shotMode: 'sentence', visualStyle: 'flatExplain',
        width: 1920, height: 1080, imageWidth: 2048, imageHeight: 1152,
      },
      outline: {
        title: '阿里巴巴',
        structure: 'thesis',
        coldOpen: null,
        chapters: Array.from({ length: 8 }, (_, i) => ({
          title: `第 ${i + 1} 章`, seconds: 90, beats: ['一个具体事实'],
        })),
      },
      segments: [],
      shotPlan: [],
      log: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  })
  llmQueue = [
    JSON.stringify({ coldOpen: { title: '罚单', seconds: 25, beats: ['2021 年 4 月，182.28 亿元罚单'] } }),
    JSON.stringify({ chapters: [{ idx: 0, text: '2021 年 4 月，一张 182.28 亿元的罚单落下。', image: '一张罚单压在桌上' }] }),
    JSON.stringify({ segments: [{ idx: 0, prompts: [{ frame: '近景', subject: '一张罚单压在桌上', environment: '办公室', foreground: '无', light: '侧光' }] }] }),
  ]
  try {
    const res = await postJson('/cold-open', { id })
    assert.equal(res.status, 200, await res.text())
    const item = await waitTask(id, 5000)
    assert.equal(item.task.error, null)
    assert.equal(item.outline.coldOpen.title, '罚单')
    assert.equal(item.segments[0].chapter, '罚单')
    assert.equal(item.segments[0].imagePrefix, 'cold', '冷开场要用 cold-* 命名，不能占用正片 s001')
    assert.match(item.segments[0].text, /182\.28/)
    assert.ok(item.segments[0].shots.length >= 1, '冷开场应该已经按句切好镜')
    assert.match(item.segments[0].shots[0].prompt, /Frame:/)
  } finally {
    llmQueue = []
  }
})

test('POST settings/secrets：封面通道地址、模型、密钥独立保存', async () => {
  const res = await postJson('/settings', {
    settings: {
      coverImageEndpoint: 'https://api.minimaxi.com/v1',
      coverImageModel: 'MiniMax-H3-Image-Highspeed',
    },
  })
  assert.equal(res.status, 200)
  const saved = await res.json()
  assert.equal(saved.settings.coverImageEndpoint, 'https://api.minimaxi.com/v1')
  assert.equal(saved.settings.coverImageModel, 'MiniMax-H3-Image-Highspeed')

  const secret = await postJson('/secrets', { coverImageKey: 'sk-test-cover' })
  assert.equal(secret.status, 200)
  assert.equal((await secret.json()).secrets.coverImageKey, true)

  const state = await (await probe('/state')).json()
  assert.equal(state.settings.coverImageEndpoint, 'https://api.minimaxi.com/v1')
  assert.equal(state.settings.coverImageModel, 'MiniMax-H3-Image-Highspeed')
  assert.equal(state.secrets.coverImageKey, true)
})
