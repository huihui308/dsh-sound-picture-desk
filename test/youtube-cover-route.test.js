import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_cover_route'
const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
let home = ''
let server = null
let base = ''
const savedEnv = {}

function run(bin, args) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(String(stderr || err.message).slice(-400)))
      else resolve({ stdout, stderr })
    })
  })
}

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function makeFixtureImage(file) {
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=1',
    '-frames:v', '1', file,
  ])
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-cover-route-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const project = join(root, 'projects', ITEM_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  await makeFixtureImage(join(project, 'images', 'hero.png'))
  const now = new Date().toISOString()
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: 'Alibaba: From 1999 to 2026',
      topic: 'Alibaba',
      language: 'en',
      format: 'long',
      targetMinutes: 12,
      settings: { format: 'long', width: 1920, height: 1080, intro: 'none' },
      createdAt: now,
      updatedAt: now,
      log: [],
      segments: [{
        id: 'seg_1',
        idx: 0,
        text: 'Jack Ma is drawing a diagram.',
        imagePath: 'images/hero.png',
        shots: [{
          id: 'shot_1',
          idx: 0,
          text: 'Jack Ma is drawing a diagram.',
          prompt: 'Frame: medium close-up\nSubject: Jack Ma holding a pen and drawing',
          imagePath: 'images/hero.png',
        }],
      }],
    }],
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

test('没有 publish.json 也能生成 YouTube 封面并保存新文案字段', async () => {
  const res = await postJson('/publish/cover', {
    id: ITEM_ID,
    platform: 'youtube',
    headline: 'ALIBABA',
    subline: '1999 → 2026',
    badge: '27 YEARS',
    style: 'left',
  })
  assert.equal(res.status, 200)
  const { publish } = await res.json()
  assert.equal(publish.coverYoutube.headline, 'ALIBABA')
  assert.equal(publish.coverYoutube.subline, '1999 → 2026')
  assert.equal(publish.coverYoutube.badge, '27 YEARS')
  assert.equal(publish.coverYoutube.style, 'left')
  assert.equal(publish.coverYoutube.width, 1280)
  assert.equal(publish.coverYoutube.height, 720)
  const file = join(home, 'sound-picture-desk', 'projects', ITEM_ID, publish.coverYoutube.path)
  assert.ok((await stat(file)).isFile())
})

test('非法排版回落 right，并保留已生成文案', async () => {
  const res = await postJson('/publish/cover', {
    id: ITEM_ID,
    platform: 'youtube',
    style: 'sparkles',
  })
  assert.equal(res.status, 200)
  const { publish } = await res.json()
  assert.equal(publish.coverYoutube.style, 'right')
  assert.equal(publish.coverYoutube.headline, 'ALIBABA')
})

test('publish.json 里的封面路径还在、文件丢了时会重新生成', async () => {
  const read = await postJson('/publish/read', { id: ITEM_ID })
  const before = (await read.json()).publish.coverYoutube.path
  await rm(join(home, 'sound-picture-desk', 'projects', ITEM_ID, before))

  const res = await postJson('/publish/cover', { id: ITEM_ID, platform: 'youtube' })
  assert.equal(res.status, 200)
  const { publish } = await res.json()
  assert.notEqual(publish.coverYoutube.path, before)
  const file = join(home, 'sound-picture-desk', 'projects', ITEM_ID, publish.coverYoutube.path)
  assert.ok((await stat(file)).isFile())
  const saved = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'projects', ITEM_ID, 'publish.json'), 'utf8'))
  assert.equal(saved.coverYoutube.headline, 'ALIBABA')
})

test('可把现有 YouTube 缩略图设为成片首帧封面', async () => {
  await postJson('/publish/cover', { id: ITEM_ID, platform: 'youtube' })
  const res = await postJson('/publish/cover-as-video', { id: ITEM_ID })
  assert.equal(res.status, 200)
  const { publish } = await res.json()

  const state = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
  const item = state.items.find(row => row.id === ITEM_ID)
  assert.equal(item.cover.path, publish.coverYoutube.path)
  assert.equal(item.cover.width, 1280)
  assert.equal(item.cover.height, 720)
  assert.equal(item.settings.coverInVideo, true)
})
