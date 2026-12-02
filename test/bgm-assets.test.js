// BGM 素材目录：/state 要列出文件，/bgm/ 能试听，目录穿越要被挡住。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('BGM 素材：列目录、能试听、拒绝目录穿越', { timeout: 60_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-bgm-assets-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const bgm = join(root, 'assets', 'bgm')
  await mkdir(bgm, { recursive: true })
  const bytes = Buffer.from('ID3 fake mp3 payload')
  await writeFile(join(bgm, 'theme.mp3'), bytes)
  // 诱饵必须用音频扩展名、且放在 bgm 的父目录：否则扩展名白名单/文件不存在会先挡住，测不到路径穿越
  await writeFile(join(root, 'assets', 'leak.mp3'), Buffer.from('leak payload'))
  await writeFile(join(root, 'state.json'), JSON.stringify({ version: 1, settings: {}, items: [] }))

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
    const state = await (await fetch(base + '/state')).json()
    assert.ok(state.bgmFiles.some(row => row.name === 'theme.mp3' && row.size === bytes.length))
    assert.match(state.bgmDir, /assets\/bgm$/)

    const file = await fetch(base + '/bgm/theme.mp3')
    assert.equal(file.status, 200)
    assert.match(file.headers.get('content-type') || '', /audio\/mpeg/)
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), bytes)

    const traversal = await fetch(base + '/bgm/..%2Fstate.json')
    assert.equal(traversal.status, 404)
    // 关键回归：父目录里一个合法的 .mp3 不能被 ../ 读出去
    const leak = await fetch(base + '/bgm/..%2Fleak.mp3')
    assert.equal(leak.status, 404)
    assert.notEqual(await leak.text(), 'leak payload')
  } finally {
    await new Promise(resolve => server.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    await rm(home, { recursive: true, force: true })
  }
})
