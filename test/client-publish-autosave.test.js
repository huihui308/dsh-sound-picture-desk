import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

let definition
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
vm.runInNewContext(source, {
  window: {
    __ModuleLoader__: {
      load(next) { definition = next },
    },
  },
})

// 错误边界用的是 class 组件，mock 里必须有 Component 才能被 extends
class Component {
  constructor(props) {
    this.props = props
    this.state = {}
  }

  setState(partial) {
    this.state = { ...this.state, ...(typeof partial === 'function' ? partial(this.state) : partial) }
  }
}

const React = {
  Component,
  createElement() {},
  Fragment: {},
  useCallback(fn) { return fn },
  useEffect() {},
  useMemo(fn) { return fn() },
  useRef(value) { return { current: value } },
  useState(value) { return [typeof value === 'function' ? value() : value, () => {}] },
}
const plugin = definition.factory(() => React)
const { createSerialSaveRunner } = plugin.__test

test('保存期间继续输入：旧响应不回写，自动补存最新草稿', async () => {
  let revision = 1
  let current = { xiaohongshu: { title: '旧标题' } }
  let releaseFirst
  const sent = []
  const committed = []
  const runner = createSerialSaveRunner({
    readSnapshot: () => ({
      payload: JSON.parse(JSON.stringify(current)),
      revision,
    }),
    readRevision: () => revision,
    send: snapshot => {
      sent.push(snapshot.payload)
      if (sent.length === 1) return new Promise(resolve => { releaseFirst = resolve })
      return Promise.resolve({ variants: snapshot.payload })
    },
    commit: (publish, unchanged) => committed.push({ publish, unchanged }),
  })

  const pending = runner()
  assert.deepEqual(sent[0], { xiaohongshu: { title: '旧标题' } })

  current = { xiaohongshu: { title: '新标题' } }
  revision = 2
  releaseFirst({ variants: { xiaohongshu: { title: '旧标题' } } })

  const latest = await pending
  assert.equal(sent.length, 2)
  assert.deepEqual(sent[1], { xiaohongshu: { title: '新标题' } })
  assert.deepEqual(latest, { variants: { xiaohongshu: { title: '新标题' } } })
  assert.equal(committed[0].unchanged, false, '旧请求不能覆盖本地草稿')
  assert.equal(committed[1].unchanged, true, '最新请求才允许回写')
})

test('重叠调用复用同一轮保存，并在当前请求后补存', async () => {
  let revision = 1
  let current = { x: { posts: ['一'] } }
  let release
  const sent = []
  const runner = createSerialSaveRunner({
    readSnapshot: () => ({ payload: current, revision }),
    readRevision: () => revision,
    send: snapshot => {
      sent.push(snapshot.payload)
      if (sent.length === 1) return new Promise(resolve => { release = resolve })
      return Promise.resolve({ variants: snapshot.payload })
    },
    commit: () => {},
  })

  const first = runner()
  current = { x: { posts: ['一', '二'] } }
  revision = 2
  const second = runner()
  assert.equal(first, second)

  release({ variants: { x: { posts: ['一'] } } })
  await first
  assert.equal(sent.length, 2)
  assert.deepEqual(sent[1], { x: { posts: ['一', '二'] } })
})

test('保存失败不调用 commit，本地草稿由调用方保留', async () => {
  let committed = false
  let finished = false
  let error = null
  const runner = createSerialSaveRunner({
    readSnapshot: () => ({ payload: { text: '本地内容' }, revision: 1 }),
    readRevision: () => 1,
    send: async () => { throw new Error('网络失败') },
    commit: () => { committed = true },
    onError: err => { error = err },
    onFinish: () => { finished = true },
  })

  assert.equal(await runner(), null)
  assert.equal(committed, false)
  assert.equal(error.message, '网络失败')
  assert.equal(finished, true)
})

test('自动保存进行中同步修订结果：旧响应不回写，随后补存修订版', async () => {
  let revision = 1
  let current = { xiaohongshu: { title: '保存前' } }
  let release
  const sent = []
  const committed = []
  const runner = createSerialSaveRunner({
    readSnapshot: () => ({ payload: current, revision }),
    readRevision: () => revision,
    send: snapshot => {
      sent.push(snapshot.payload)
      if (sent.length === 1) return new Promise(resolve => { release = resolve })
      return Promise.resolve({ variants: snapshot.payload })
    },
    commit: (publish, unchanged) => committed.push({ publish, unchanged }),
  })

  const pending = runner()
  current = { xiaohongshu: { title: '修订后' } }
  revision += 1
  release({ variants: { xiaohongshu: { title: '保存前' } } })
  await pending

  assert.equal(committed[0].unchanged, false)
  assert.deepEqual(sent[1], { xiaohongshu: { title: '修订后' } })
  assert.deepEqual(committed.at(-1).publish, { variants: { xiaohongshu: { title: '修订后' } } })
})
