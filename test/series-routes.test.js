import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let home = ''
let server = null
let base = ''
const savedEnv = {}

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function readState() {
  const res = await fetch(base + '/state')
  assert.equal(res.status, 200)
  return res.json()
}

async function createSeries(name = '机器来了以后') {
  const res = await postJson('/series', {
    op: 'create',
    series: {
      name,
      brief: '机器出现后，消失的是什么？',
      motif: '手、工具与机器',
      language: 'zh',
      format: 'long',
      targetMinutes: 14,
      structure: 'thesis',
      segmentSeconds: 90,
      visualStyle: 'flatExplain',
      width: 1920,
      height: 1080,
    },
  })
  assert.equal(res.status, 200)
  return (await res.json()).series
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-series-workspace-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  await mkdir(join(home, 'sound-picture-desk'), { recursive: true })
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [],
    ideas: [],
  }))
  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const ctx = {
    webServer,
    connection,
    get: name => (name === 'connection' ? connection : null),
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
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

test('GET /state 暴露空系列列表', async () => {
  const state = await readState()
  assert.deepEqual(state.series, [])
})

test('POST /series create 与 update：创建系列并修改共享默认值', async () => {
  const series = await createSeries('接口系列')
  assert.match(series.id, /^sr_/)
  assert.equal(series.name, '接口系列')
  assert.equal(series.targetMinutes, 14)

  const res = await postJson('/series', {
    op: 'update',
    id: series.id,
    series: {
      name: '接口系列（改）',
      brief: '新的系列简介',
      motif: '机器',
      language: 'en',
      format: 'long',
      targetMinutes: 16,
      structure: 'thesis',
      segmentSeconds: 90,
      visualStyle: 'flatExplain',
      width: 1920,
      height: 1080,
    },
  })
  assert.equal(res.status, 200)
  const updated = (await res.json()).series
  assert.equal(updated.name, '接口系列（改）')
  assert.equal(updated.language, 'en')
  assert.equal(updated.targetMinutes, 16)

  const state = await readState()
  assert.equal(state.series.find(row => row.id === series.id).name, '接口系列（改）')
})

test('POST /create 带 seriesId：继承系列默认值并递增 episodeNo', async () => {
  const series = await createSeries('分集编号系列')
  for (const [index, topic] of ['第一集', '第二集'].entries()) {
    const res = await postJson('/create', { topic: `${topic} ${series.id}`, seriesId: series.id })
    assert.equal(res.status, 200)
    const body = await res.json()
    const item = body.items.find(row => row.topic === `${topic} ${series.id}`)
    assert.equal(item.seriesId, series.id)
    assert.equal(item.episodeNo, index + 1)
    assert.equal(item.format, 'long')
    assert.equal(item.targetMinutes, 14)
    assert.equal(item.settings.structure, 'thesis')
    assert.equal(item.settings.visualStyle, 'flatExplain')
    assert.equal(item.settings.width, 1920)
    assert.equal(item.settings.height, 1080)
  }
})

test('同一系列并发建集也不会撞 episodeNo', async () => {
  const series = await createSeries('并发分集系列')
  const topics = ['并发甲', '并发乙', '并发丙'].map(name => `${name} ${series.id}`)
  const responses = await Promise.all(topics.map(topic => postJson('/create', { topic, seriesId: series.id })))
  assert.deepEqual(responses.map(row => row.status), [200, 200, 200])
  const state = await readState()
  const episodes = state.items
    .filter(item => item.seriesId === series.id)
    .map(item => item.episodeNo)
    .sort((a, b) => a - b)
  assert.deepEqual(episodes, [1, 2, 3])
})

test('POST /series attach：把已有单条项目归入系列并保留原项目', async () => {
  const series = await createSeries('导入系列')
  const created = await postJson('/create', { topic: `已有单条 ${series.id}`, targetMinutes: 6 })
  assert.equal(created.status, 200)
  const item = (await created.json()).items.find(row => row.topic === `已有单条 ${series.id}`)
  assert.equal(item.seriesId ?? null, null)

  const res = await postJson('/series', { op: 'attach', id: series.id, itemId: item.id })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.item.seriesId, series.id)
  assert.equal(body.item.episodeNo, 1)

  const state = await readState()
  const saved = state.items.find(row => row.id === item.id)
  assert.equal(saved.seriesId, series.id)
  assert.equal(saved.episodeNo, 1)
  assert.equal(saved.title, item.title)
})

test('修改系列默认值不改写已建分集', async () => {
  const series = await createSeries('默认值隔离系列')
  const topic = `已建分集 ${series.id}`
  const created = await postJson('/create', { topic, seriesId: series.id })
  assert.equal(created.status, 200)

  const updated = await postJson('/series', {
    op: 'update',
    id: series.id,
    series: {
      name: series.name,
      targetMinutes: 18,
      visualStyle: 'cinematic',
      width: 1080,
      height: 1920,
    },
  })
  assert.equal(updated.status, 200)

  const state = await readState()
  const item = state.items.find(row => row.topic === topic)
  assert.equal(item.targetMinutes, 14)
  assert.equal(item.settings.visualStyle, 'flatExplain')
  assert.equal(item.settings.width, 1920)
  assert.equal(item.settings.height, 1080)
})

test('重复导入同一项目到同一系列不会重复占号', async () => {
  const series = await createSeries('重复导入系列')
  const created = await postJson('/create', { topic: `重复导入项目 ${series.id}` })
  const item = (await created.json()).items.find(row => row.topic === `重复导入项目 ${series.id}`)
  const first = await postJson('/series', { op: 'attach', id: series.id, itemId: item.id })
  assert.equal(first.status, 200)
  const firstBody = await first.json()
  const second = await postJson('/series', { op: 'attach', id: series.id, itemId: item.id })
  assert.equal(second.status, 200)
  const secondBody = await second.json()
  assert.equal(firstBody.item.episodeNo, 1)
  assert.equal(secondBody.item.episodeNo, 1)
})

test('带不存在的 seriesId 建项目 → 404，不产生孤儿项目', async () => {
  const res = await postJson('/create', { topic: `孤儿项目 ${Date.now()}`, seriesId: 'sr_missing' })
  assert.equal(res.status, 404)
})
