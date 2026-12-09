import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_xhs_long'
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
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-xhs-long-'))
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
      title: '十一号尸体',
      topic: '鹤岗 1·28 大案',
      language: 'zh',
      format: 'long',
      targetMinutes: 10,
      settings: { format: 'long', width: 1920, height: 1080, transition: 'none', intro: 'none', coverInVideo: false },
      outline: {
        title: '十一号尸体',
        angle: '',
        structure: 'thesis',
        chapters: [
          { title: '第一章', seconds: 300, beats: ['a'] },
          { title: '第二章', seconds: 300, beats: ['b'] },
          { title: '第三章', seconds: 300, beats: ['c'] },
        ],
        warnings: [],
      },
      createdAt: now, updatedAt: now, log: [],
      render: { path: 'renders/v.mp4', secs: 622.5, at: now },
      segments: [
        { id: 'seg_1', idx: 0, text: '一句。', chapter: '第一章', audioSecs: 200, audioPath: 'audio/1.mp3', imagePath: null, shots: [] },
        { id: 'seg_2', idx: 1, text: '二句。', chapter: '第二章', audioSecs: 200, audioPath: 'audio/2.mp3', imagePath: null, shots: [] },
        { id: 'seg_3', idx: 2, text: '三句。', chapter: '第三章', audioSecs: 200, audioPath: 'audio/3.mp3', imagePath: null, shots: [] },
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

test('中文横屏长片发布视图：小红书 / YouTube / B站三平台，缺竖版只提醒', async () => {
  const res = await postJson('/publish/read', { id: ITEM_ID })
  assert.equal(res.status, 200)
  const { publish } = await res.json()
  assert.deepEqual(publish.platforms.map(row => row.id), ['xiaohongshu', 'youtube', 'bilibili'])
  assert.deepEqual(publish.targets, ['xiaohongshu', 'youtube', 'bilibili'])
  assert.ok(publish.checks.some(row => row.id === 'xiaohongshu-vertical' && row.state === 'warn'))
  assert.equal(publish.copyTexts.xiaohongshu, '')
  assert.ok(!publish.checks.some(row => row.id === 'xiaohongshu-vertical' && row.state === 'error'))
})
