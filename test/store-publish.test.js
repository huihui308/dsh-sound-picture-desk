import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, mkdir, writeFile, readFile, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store } from '../src/store.js'

test('publish.json 默认结构、写入与重读', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    const store = new Store(root)
    const empty = await store.readPublish('item_x')
    assert.deepEqual(empty.targets, ['xiaohongshu', 'x'])
    assert.equal(empty.schemaVersion, 1)
    const { publish } = await store.mutatePublish('item_x', draft => {
      draft.targets = ['x']
      draft.variants.x.text = 'hello'
      draft.variants.xiaohongshu.tags = ['#唐朝', '唐朝']
      return null
    })
    // V1 固定双平台，旧数据里的窄 targets 会被修正
    assert.deepEqual(publish.targets, ['xiaohongshu', 'x'])
    assert.equal(publish.variants.xiaohongshu.tags.length, 1)
    assert.ok(publish.updatedAt)
    const again = await store.readPublish('item_x')
    assert.equal(again.variants.x.text, 'hello')
    assert.deepEqual(again.targets, ['xiaohongshu', 'x'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('itemDir 拒绝路径穿越的 itemId，不能把目录建到 projects 之外', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    const store = new Store(root)
    for (const id of ['../../x', '..', 'a/b', '', 'x'.repeat(65)]) {
      assert.throws(() => store.itemDir(id), /项目 id/)
      await assert.rejects(store.ensureItemDirs(id), /项目 id/)
    }
    assert.match(store.itemDir('bk_abc123'), /projects[\\/]bk_abc123$/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('坏 JSON 会拒绝读写，不覆盖原文件', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    const store = new Store(root)
    const dir = join(root, 'projects', 'item_bad')
    await mkdir(dir, { recursive: true })
    const file = join(dir, 'publish.json')
    await writeFile(file, '{not json', 'utf8')
    await assert.rejects(store.readPublish('item_bad'), /不是有效的 JSON/)
    await assert.rejects(store.mutatePublish('item_bad', draft => draft), /不是有效的 JSON/)
    assert.equal(await readFile(file, 'utf8'), '{not json')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('陈旧锁会被接管，不会一直 503', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    const store = new Store(root)
    const dir = join(root, 'projects', 'item_lock')
    await mkdir(dir, { recursive: true })
    const lock = join(dir, 'publish.json.lock')
    await writeFile(lock, 'stale-pid', 'utf8')
    const old = new Date(Date.now() - 60_000)
    await utimes(lock, old, old)
    const { publish } = await store.mutatePublish('item_lock', draft => {
      draft.variants.x.text = 'after-stale'
      return null
    })
    assert.equal(publish.variants.x.text, 'after-stale')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('两次并发读改写都保留', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    const store = new Store(root)
    await Promise.all([
      store.mutatePublish('item_c', draft => { draft.variants.x.text = 'one'; return null }),
      store.mutatePublish('item_c', draft => { draft.variants.xiaohongshu.title = 'two'; return null }),
    ])
    const publish = await store.readPublish('item_c')
    assert.equal(publish.variants.x.text, 'one')
    assert.equal(publish.variants.xiaohongshu.title, 'two')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('两个 Store 并发保存不同通道密钥不会丢键', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    // 模拟桌面端和 Web 端两个 Host 同时写同一个 secrets.json
    const desktop = new Store(root)
    const web = new Store(root)
    await Promise.all([
      desktop.writeSecrets({ ttsKey: 'tts-only' }),
      web.writeSecrets({ imageKey: 'image-only' }),
    ])
    const secrets = JSON.parse(await readFile(join(root, 'secrets.json'), 'utf8'))
    assert.equal(secrets.ttsKey, 'tts-only')
    assert.equal(secrets.imageKey, 'image-only')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('secrets.json 坏掉时拒绝覆盖原文件', async () => {
  const root = await mkdtemp(join(tmpdir(), 'sd-store-'))
  try {
    const store = new Store(root)
    const file = join(root, 'secrets.json')
    await writeFile(file, '{broken', 'utf8')
    await assert.rejects(store.readSecrets(), /secrets\.json 不是有效的 JSON/)
    await assert.rejects(store.writeSecrets({ ttsKey: 'new-key' }), /secrets\.json 不是有效的 JSON/)
    assert.equal(await readFile(file, 'utf8'), '{broken')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
