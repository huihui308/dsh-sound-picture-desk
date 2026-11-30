// 手动参考：只写描述 / 传一张照片作为定稿参考。照片是「日军军装画错」这类问题的直接解法。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_anchor_add'
// 1x1 透明 PNG
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

test('anchors/add：手动描述与上传照片两条路都能落盘', { timeout: 30_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-anchor-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'anchors'), { recursive: true })
  const now = new Date().toISOString()
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID, title: '参考测试', topic: '测试', createdAt: now, updatedAt: now, log: [],
      segments: [{ id: 'seg_1', idx: 0, text: '日军来了。', imagePrompt: '', audioPath: null, audioSecs: 0 }],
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
  const server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
  const post = body => fetch(base + '/anchors/add', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  try {
    const manual = await post({
      id: ITEM_ID, name: '日军士兵', kind: 'person',
      keywords: '日军，日本兵，鬼子',
      desc: '土黄色昭五式军装、战斗帽帽正黄星、皮靴、绑腿、三八式步枪',
    })
    if (manual.status !== 200) console.log('MANUAL_ADD_BODY', await manual.text())
    assert.equal(manual.status, 200)
    const upload = await post({
      id: ITEM_ID, name: '守军', kind: 'person', desc: '中国守军',
      image: `data:image/png;base64,${PNG_B64}`,
    })
    if (upload.status !== 200) console.log('UPLOAD_BODY', await upload.text())
    assert.equal(upload.status, 200)
    const data = await upload.json()
    const [manualRow, uploadRow] = data.anchors
    assert.equal(manualRow.source, 'manual')
    assert.deepEqual(manualRow.keywords, ['日军', '日本兵', '鬼子'])
    assert.equal(manualRow.approved, null)
    assert.equal(uploadRow.source, 'upload')
    assert.ok(uploadRow.approved.startsWith('anchors/manual-'))
    assert.deepEqual(uploadRow.candidates, [uploadRow.approved])
    const files = await readdir(join(project, 'anchors'))
    assert.ok(files.some(name => `anchors/${name}` === uploadRow.approved))

    const savedState = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
    assert.equal(savedState.items[0].anchors.length, 2)
  } finally {
    await new Promise(resolve => server.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    await rm(home, { recursive: true, force: true })
  }
})
