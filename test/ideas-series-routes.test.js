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

const seriesJson = JSON.stringify({
  series: {
    name: 'Every Rank',
    format: 'Your Life as Every X Rank',
    motif: 'half-empty vending machine',
    episodes: [
      { title: 'The Student Pilot', hook: 'First solo', minutes: 18, structure: 'povLadder' },
      { title: 'The Captain', hook: 'Top rank', minutes: 16, structure: 'povLadder' },
    ],
  },
})

function fakeLlm() {
  return {
    prepareCall: async () => ({
      config: {},
      stream: async function* () {
        yield { type: 'text-delta', text: seriesJson }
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

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-series-'))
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
  const llm = fakeLlm()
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

test('ideas/generate series：返回系列名、意象和分集', async () => {
  const res = await postJson('/ideas', {
    op: 'generate', mode: 'series', region: '日本', structure: 'povLadder', count: 1,
  })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.series.name, 'Every Rank')
  assert.equal(body.series.motif, 'half-empty vending machine')
  assert.equal(body.series.episodes.length, 2)
  assert.equal(body.series.episodes[0].structure, 'povLadder')
})

test('ideas/add-series：一次写入所有分集，带系列字段和长解说格式', async () => {
  const data = await (await postJson('/ideas', {
    op: 'generate', mode: 'series', region: '日本', structure: 'povLadder', count: 1,
  })).json()
  const res = await postJson('/ideas', {
    op: 'add-series', series: data.series, region: '日本', era: '现代', field: '人物', language: 'en',
  })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.added, 2)
  assert.equal(body.ideas.length, 2)
  assert.equal(body.ideas[0].seriesName, 'Every Rank')
  assert.equal(body.ideas[0].seriesFormat, 'Your Life as Every X Rank')
  assert.equal(body.ideas[0].seriesMotif, 'half-empty vending machine')
  assert.equal(body.ideas[0].format, 'long')
  assert.equal(body.ideas[0].language, 'en')
  assert.equal(body.ideas[0].structure, 'povLadder')
})
