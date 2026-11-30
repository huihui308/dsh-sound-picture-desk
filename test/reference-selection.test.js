// 参考图选择：手动上传的照片，只在该镜点名它（名字/匹配词）时才传给本机 /generate。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_ref_select'
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('点名日军时带上传的参考照片；不点名的镜头不带', { timeout: 30_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-ref-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'anchors'), { recursive: true })
  await mkdir(join(project, 'images'), { recursive: true })
  const refRel = 'anchors/manual-ref.png'
  await writeFile(join(project, refRel), Buffer.from(PNG_B64, 'base64'))
  const now = new Date().toISOString()
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID, title: '参考选择测试', topic: '测试', createdAt: now, updatedAt: now, log: [],
      settings: { shotMode: 'segment', imageModel: 'fake', imageWidth: 1152, imageHeight: 2048 },
      anchors: [{
        id: 'anc_jp', name: '日军士兵', kind: 'person', desc: '昭五式军装', keywords: ['日军', '日本兵'],
        candidates: [refRel], approved: refRel, source: 'upload', at: now,
      }],
      segments: [
        { id: 'seg_jp', idx: 0, text: '日军来了。', imagePrompt: '两名日军士兵在江边', audioPath: null, audioSecs: 0 },
        { id: 'seg_cn', idx: 1, text: '守军还击。', imagePrompt: '中国守军在炮台上', audioPath: null, audioSecs: 0 },
      ],
    }],
  }))

  const seen = []
  const fake = createServer((req, res) => {
    let body = ''
    req.on('data', chunk => { body += chunk })
    req.on('end', () => {
      let parsed = null
      try { parsed = JSON.parse(body) } catch {}
      seen.push(parsed)
      res.setHeader('content-type', 'application/json')
      if (String(req.url).endsWith('/generate')) {
        res.end(JSON.stringify({ ok: true, images: [{ b64: PNG_B64 }] }))
      } else {
        res.end(JSON.stringify({ data: [{ b64_json: PNG_B64 }] }))
      }
    })
  })
  await new Promise(resolve => fake.listen(0, '127.0.0.1', resolve))
  const endpoint = `http://127.0.0.1:${fake.address().port}/v1`
  const state = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
  state.items[0].settings.imageEndpoint = endpoint
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify(state))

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
  const server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
  try {
    await fetch(base + '/image', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ITEM_ID }),
    })
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(ITEM_ID).promise
    assert.equal(result.ok, true, result.error)

    assert.equal(seen.length, 2)
    const jp = seen.find(row => String(row.prompt).includes('两名日军士兵'))
    const cn = seen.find(row => String(row.prompt).includes('中国守军'))
    assert.ok(jp && cn)
    assert.deepEqual(jp.images, [join(project, refRel)])
    assert.equal(cn.images, undefined, '没点名日军的镜头不该带日军参考图')
  } finally {
    await new Promise(resolve => server.close(resolve))
    await new Promise(resolve => fake.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    await rm(home, { recursive: true, force: true })
  }
})
