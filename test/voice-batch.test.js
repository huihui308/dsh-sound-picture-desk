// 配音批处理：长解说几十段不能一段一段排队合成。
// 用本地假 TTS 服务统计并发数，不碰真密钥。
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

async function makeMp3() {
  // 私有临时目录：固定文件名会互相踩，残留的固定名还可能被预先放好的符号链接利用
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-fixture-'))
  try {
    const file = join(dir, 'fixture.mp3')
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
      '-i', 'sine=frequency=440:duration=1', '-c:a', 'libmp3lame', '-b:a', '64k', file])
    return (await readFile(file)).toString('base64')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

function fakeTtsServer(b64) {
  const stats = { requests: 0, active: 0, maxActive: 0 }
  const server = createServer((req, res) => {
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', async () => {
      if (!req.url.endsWith('/chat/completions')) {
        res.statusCode = 404
        res.end('{}')
        return
      }
      stats.requests += 1
      stats.active += 1
      stats.maxActive = Math.max(stats.maxActive, stats.active)
      await new Promise(resolve => setTimeout(resolve, 120))
      stats.active -= 1
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ choices: [{ message: { audio: { data: b64 } } }] }))
    })
  })
  return { server, stats }
}

test('配音按 2 路以上并发，并写回每段的 audioPath/audioSecs', { timeout: 90_000 }, async t => {
  if (!(await requireFfmpeg(t))) return
  const mp3 = await makeMp3()
  const fake = fakeTtsServer(mp3)
  await new Promise(resolve => fake.server.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.server.address().port}/v1`

  // 监听中的 server 必须先挂清理：后面任何一步抛错都不能把它留到进程退出，否则整套件会挂住
  let server = null
  let home = ''
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  t.after(async () => {
    if (server) await new Promise(resolve => server.close(resolve))
    await new Promise(resolve => fake.server.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    if (home) await rm(home, { recursive: true, force: true })
  })

  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-voice-batch-'))
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const itemId = 'bk_voice_batch'
  const project = join(root, 'projects', itemId)
  await mkdir(join(project, 'audio'), { recursive: true })
  await mkdir(join(project, 'work'), { recursive: true })
  await writeFile(join(root, 'secrets.json'), JSON.stringify({ ttsKey: 'test-key' }))
  const now = new Date().toISOString()
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: itemId,
      title: '配音并发测试',
      topic: '测试',
      createdAt: now,
      updatedAt: now,
      log: [],
      language: 'zh',
      settings: {
        ttsEndpoint: endpoint, ttsModel: 'fake', ttsProvider: 'mimo', voice: '白桦',
      },
      segments: [1, 2, 3, 4].map(n => ({
        id: `seg_${n}`,
        idx: n - 1,
        text: `第 ${n} 段旁白，念出来刚好一秒。`,
        imagePrompt: '',
        audioPath: null,
        audioSecs: 0,
      })),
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

  const started = await fetch(base + '/tts', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: itemId }),
  })
  assert.equal(started.status, 200)
  const { taskOf } = await import('../src/jobs.js')
  const result = await taskOf(itemId).promise
  assert.equal(result.ok, true, result.error)
  assert.ok(fake.stats.maxActive >= 2, `应该并发配音，实际最大并发 ${fake.stats.maxActive}`)
  assert.equal(fake.stats.requests, 4)

  const state = JSON.parse(await readFile(join(root, 'state.json'), 'utf8'))
  for (const seg of state.items[0].segments) {
    assert.match(seg.audioPath, /^audio\/s00\d\.mp3$/)
    assert.ok(seg.audioSecs > 0)
  }
})
