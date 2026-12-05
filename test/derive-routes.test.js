import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SOURCE_ID = 'bk_derive_source'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
let home = ''
let server = null
let base = ''
const savedEnv = {}

const sourceChapters = Array.from({ length: 6 }, (_, i) => ({
  title: `第 ${i + 1} 章`, seconds: 90, beats: [`事实 ${i + 1}`, `细节 ${i + 1}`],
}))
const translated = JSON.stringify({
  title: 'Translated Outline',
  angle: 'Angle',
  chapters: sourceChapters.map((row, i) => ({ title: `Chapter ${i + 1}`, seconds: 90, beats: ['Fact A', 'Fact B'] })),
})
const lines = JSON.stringify({
  lines: [
    { shotIdx: 0, text: 'Line zero.' },
    { shotIdx: 1, text: 'Line one.' },
    { shotIdx: 2, text: 'Line two.' },
    { shotIdx: 3, text: 'Line three.' },
  ],
})

function fakeLlm(responses) {
  let call = 0
  return {
    prepareCall: async () => ({
      config: {},
      stream: async function* () {
        const text = responses[Math.min(call, responses.length - 1)]
        call += 1
        yield { type: 'text-delta', text }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
    listProviders: async () => [],
    listModels: async () => [],
  }
}

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function waitFor(fn, timeout = 5000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const value = await fn()
    if (value) return value
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('等待超时')
}

async function state() {
  const res = await fetch(base + '/state')
  assert.equal(res.status, 200)
  return res.json()
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-derive-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const project = join(root, 'projects', SOURCE_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  for (const name of ['s001-1.png', 's001-2.png', 's002-1.png', 's002-2.png']) {
    await writeFile(join(project, 'images', name), PNG)
  }
  const now = new Date().toISOString()
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: SOURCE_ID,
      title: '源长片',
      topic: '测试',
      language: 'zh',
      format: 'long',
      targetMinutes: 9,
      settings: { format: 'long', structure: 'entireHistory', visualStyle: 'flatExplain', width: 1920, height: 1080, imageWidth: 2048, imageHeight: 1152 },
      outline: { title: '源长片', angle: '', structure: 'entireHistory', chapters: sourceChapters, warnings: [] },
      createdAt: now, updatedAt: now, log: [],
      segments: [
        { id: 'seg_1', idx: 0, text: '第一段', chapter: '第 1 章', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: 'images/s001-1.png', shots: [
          { id: 'sh1', idx: 0, text: '第一句', prompt: 'a cell', imagePath: 'images/s001-1.png', imageAt: null, imageSize: null, error: null },
          { id: 'sh2', idx: 1, text: '第二句', prompt: 'a guard', imagePath: 'images/s001-2.png', imageAt: null, imageSize: null, error: null },
        ] },
        { id: 'seg_2', idx: 1, text: '第二段', chapter: '第 1 章', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: 'images/s002-1.png', shots: [
          { id: 'sh3', idx: 0, text: '第三句', prompt: 'a door', imagePath: 'images/s002-1.png', imageAt: null, imageSize: null, error: null },
          { id: 'sh4', idx: 1, text: '第四句', prompt: 'a road', imagePath: 'images/s002-2.png', imageAt: null, imageSize: null, error: null },
        ] },
      ],
    }],
  }))
  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const llm = fakeLlm([translated, lines])
  const ctx = {
    webServer,
    connection,
    get: name => (name === 'connection' ? connection : name === 'llm' ? llm : name === 'agentDefaultModel' ? { currentSelection: () => ({ provider: 'fake', model: 'fake' }) } : null),
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
  if (!handler) throw new Error('Host 没有注册路由')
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

test('derive：创建兄弟项目、复制图片、翻译大纲', async () => {
  const res = await postJson('/derive', { id: SOURCE_ID, language: 'en' })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(body.id && body.id !== SOURCE_ID)
  const data = await waitFor(async () => {
    const d = await state()
    const item = d.items.find(row => row.id === body.id)
    return item && !item.task?.running ? d : null
  })
  const item = data.items.find(row => row.id === body.id)
  assert.equal(item.language, 'en')
  assert.equal(item.derivedMode, 'sharedShots')
  assert.equal(item.derivedFrom, SOURCE_ID)
  assert.equal(item.shotPlanCount, 4)
  assert.equal(item.outline.title, 'Translated Outline')
  assert.equal(item.outline.chapters.length, 6)
  const img = await fetch(`${base}/media/${body.id}/images/s001-1.png`)
  assert.equal(img.status, 200)
})

test('derive/write：按镜写目标语言稿，每段最多 4 镜', async () => {
  const data = await state()
  const derived = data.items.find(row => row.derivedMode === 'sharedShots')
  assert.ok(derived, '先跑 derive 测试')
  const res = await postJson('/derive/write', { id: derived.id })
  assert.equal(res.status, 200)
  const after = await waitFor(async () => {
    const d = await state()
    const item = d.items.find(row => row.id === derived.id)
    return item && item.counts.segments > 0 && !item.task?.running ? item : null
  })
  assert.equal(after.counts.segments, 1)
  assert.equal(after.segments[0].shots.length, 4)
  assert.match(after.segments[0].text, /Line zero/)
  assert.equal(after.segments[0].shots[0].imagePath, 'images/s001-1.png')
})

test('shot-text：按镜改词，重算段文字并清音频', async () => {
  const data = await state()
  const derived = data.items.find(row => row.derivedMode === 'sharedShots')
  // 段与镜是 /derive/write 写进去的：前置用例没跑时给出可读提示，别在下一行抛 TypeError
  assert.ok(derived?.segments?.[0], '先跑 derive/write 测试')
  const seg = derived.segments[0]
  const shot = seg.shots[1]
  const res = await postJson('/shot-text', { id: derived.id, segId: seg.id, shotId: shot.id, text: 'Changed line.' })
  assert.equal(res.status, 200)
  const body = await res.json()
  const next = body.item.segments[0]
  assert.match(next.text, /Changed line/)
  assert.equal(next.audioPath, null)
  assert.equal(next.shots[1].imagePath, shot.imagePath)
})

test('segments：派生项目拒绝整段改文字', async () => {
  const data = await state()
  const derived = data.items.find(row => row.derivedMode === 'sharedShots')
  // 整段改文字只需要段 id；但段同样是 /derive/write 建的，缺了要说明前置用例
  assert.ok(derived?.segments?.[0], '先跑 derive/write 测试')
  const res = await postJson('/segments', { id: derived.id, segment: { id: derived.segments[0].id, text: '整段改' } })
  assert.equal(res.status, 400)
})
