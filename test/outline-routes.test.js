import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const LONG_ID = 'bk_outline_long'
const EXPAND_ID = 'bk_outline_expand'
let home = ''
let server = null
let base = ''
const savedEnv = {}

const chapters = n => Array.from({ length: n }, (_, i) => ({
  title: `第 ${i + 1} 步`,
  seconds: 90,
  beats: [`事实 ${i + 1}`],
}))

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-outline-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const now = new Date().toISOString()
  const baseItem = {
    topic: '测试', createdAt: now, updatedAt: now, log: [], language: 'zh',
    targetMinutes: 12, format: 'long', settings: { format: 'long', structure: 'ordeal' },
  }
  await mkdir(join(root, 'projects', LONG_ID), { recursive: true })
  await mkdir(join(root, 'projects', EXPAND_ID), { recursive: true })
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [
      { ...baseItem, id: LONG_ID, title: '大纲测试', segments: [] },
      {
        ...baseItem, id: EXPAND_ID, title: '扩写测试',
        outline: { title: '扩写测试', angle: '', structure: 'ordeal', chapters: chapters(6), warnings: [] },
        segments: [{ id: 'seg_1', idx: 0, text: '已有稿子', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: null }],
      },
    ],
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

test('GET state：暴露结构列表', async () => {
  const res = await fetch(base + '/state')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.structures.map(row => row.id), ['entireHistory', 'ordeal', 'dailyLife', 'thesis', 'companyHistory', 'povLadder'])
})

test('outline/save：按项目结构清洗并落盘', async () => {
  const res = await postJson('/outline/save', { id: LONG_ID, outline: { title: '流程', angle: '', chapters: chapters(6) } })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.item.outline.structure, 'ordeal')
  assert.equal(body.item.outline.chapters.length, 6)
})

test('outline/save：章太少按结构报错', async () => {
  const res = await postJson('/outline/save', { id: LONG_ID, outline: { chapters: chapters(1) } })
  assert.equal(res.status, 400)
})

test('outline：已有大纲且未确认重出时 409', async () => {
  const res = await postJson('/outline', { id: EXPAND_ID })
  assert.equal(res.status, 409)
})

test('expand：已有稿子且未确认替换时 409', async () => {
  const res = await postJson('/expand', { id: EXPAND_ID })
  assert.equal(res.status, 409)
})

test('create：长解说带结构', async () => {
  const res = await postJson('/create', { topic: '新长片', format: 'long', structure: 'ordeal', targetMinutes: 18 })
  assert.equal(res.status, 200)
  const body = await res.json()
  const created = body.items.find(row => row.id === body.id)
  assert.equal(created.settings.structure, 'ordeal')
  assert.equal(created.format, 'long')
})
