import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_youtube_view'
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

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-youtube-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'renders'), { recursive: true })
  await writeFile(join(project, 'renders', 'v.mp4'), 'fake-video')
  const now = new Date().toISOString()
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: 'YouTube 测试长片',
      topic: '测试',
      language: 'en',
      format: 'long',
      targetMinutes: 9,
      settings: { format: 'long', width: 1920, height: 1080, transition: 'none', intro: 'none', coverInVideo: true },
      outline: {
        title: 'Test Long',
        angle: '',
        structure: 'entireHistory',
        chapters: [
          { title: 'Chapter One', seconds: 90, beats: ['a'] },
          { title: 'Chapter Two', seconds: 90, beats: ['b'] },
          { title: 'Chapter Three', seconds: 90, beats: ['c'] },
        ],
        warnings: [],
      },
      createdAt: now, updatedAt: now, log: [],
      render: { path: 'renders/v.mp4', secs: 31, at: now },
      segments: [
        { id: 'seg_1', idx: 0, text: 'one', chapter: 'Chapter One', audioSecs: 10, audioPath: 'audio/1.mp3', imagePath: null, shots: [] },
        { id: 'seg_2', idx: 1, text: 'two', chapter: 'Chapter Two', audioSecs: 10, audioPath: 'audio/2.mp3', imagePath: null, shots: [] },
        { id: 'seg_3', idx: 2, text: 'three', chapter: 'Chapter Three', audioSecs: 10, audioPath: 'audio/3.mp3', imagePath: null, shots: [] },
      ],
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

test('长解说发布视图：英文只出 YouTube，章节按时间轴生成', async () => {
  const res = await postJson('/publish/read', { id: ITEM_ID })
  assert.equal(res.status, 200)
  const { publish } = await res.json()
  assert.deepEqual(publish.platforms.map(row => row.id), ['youtube'])
  assert.deepEqual(publish.targets, ['youtube'])
  assert.equal(publish.youtubeChapters.length, 3)
  assert.equal(publish.youtubeChapters[0].start, 0)
  assert.deepEqual(publish.youtubeChapters.map(row => row.title), ['Chapter One', 'Chapter Two', 'Chapter Three'])
  assert.ok(publish.checks.some(row => row.id === 'youtube-cover' && row.state === 'warn'))
  assert.equal(publish.variants.youtube.alteredContent, true)
})

test('长解说发布保存：YouTube 文案不被改回小红书/X', async () => {
  const save = await postJson('/publish/save', {
    id: ITEM_ID,
    variants: { youtube: { title: 'Long History', description: 'Body text', tags: ['a', 'b', 'c'] } },
  })
  assert.equal(save.status, 200)
  const { publish } = await save.json()
  assert.deepEqual(publish.targets, ['youtube'])
  assert.equal(publish.variants.youtube.title, 'Long History')
  assert.equal(publish.variants.youtube.alteredContent, true)
  assert.match(publish.copyTexts.youtube, /Chapters/)
  assert.match(publish.copyTexts.youtube, /0:00 Chapter One/)
})
