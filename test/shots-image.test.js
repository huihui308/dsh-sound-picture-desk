// 一句一镜的出图回归：切好的四句 → 四张图，文件名/状态/代表图都对。
// 用本地假生图服务，不碰真模型。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const ITEM_ID = 'bk_shot_image'

test('一句一镜出图：每句一张、写回 shot.imagePath、段代表图取第一张', { timeout: 90_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-shots-image-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  await mkdir(join(project, 'work'), { recursive: true })
  const png = join(home, 'fake.png')
  await run('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
    '-i', 'color=c=0x445566:s=1152x2048:d=1', '-frames:v', '1', png])
  const b64 = (await readFile(png)).toString('base64')
  const fake = createServer((req, res) => {
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ data: [{ b64_json: b64 }] }))
    })
  })
  await new Promise(resolve => fake.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.address().port}/v1`

  const now = new Date().toISOString()
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: '一句一镜出图测试',
      topic: '测试',
      createdAt: now,
      updatedAt: now,
      log: [],
      settings: {
        shotMode: 'sentence', imageEndpoint: endpoint, imageModel: 'fake',
        imageWidth: 1152, imageHeight: 2048,
      },
      segments: [1, 2].map(n => ({
        id: `seg_${n}`,
        idx: n - 1,
        text: `第${n}段第一句。第${n}段第二句。`,
        imagePrompt: '',
        shots: [1, 2].map(k => ({
          id: `shot_${n}_${k}`,
          idx: k - 1,
          text: `第${n}段第${k}句。`,
          prompt: `Frame: 中景\nSubject: 第${n}段第${k}句人物\nEnvironment: 土屋\nLight: 窗光`,
          imagePath: null,
        })),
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
  const server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
  try {
    const started = await fetch(base + '/image', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ITEM_ID }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(ITEM_ID).promise
    assert.equal(result.ok, true, result.error)

    const state = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
    const item = state.items[0]
    for (const seg of item.segments) {
      assert.equal(seg.shots.length, 2)
      for (const shot of seg.shots) {
        assert.match(shot.imagePath, new RegExp(`^images/s00${seg.idx + 1}-${shot.idx + 1}\\.png$`))
      }
      assert.equal(seg.imagePath, `images/s00${seg.idx + 1}-1.png`)
    }
    const files = await readdir(join(project, 'images'))
    assert.equal(files.length, 4)
    assert.equal(item.counts, undefined)
  } finally {
    await new Promise(resolve => server.close(resolve))
    await new Promise(resolve => fake.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    await rm(home, { recursive: true, force: true })
  }
})
