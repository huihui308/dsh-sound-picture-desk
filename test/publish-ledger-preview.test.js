// 发布页「先做」两项的回归测试：
//   1. 发布前预览 + 字段级计数（超限标红靠 data-over，这里只断言计数出现在字段旁）
//   2. 发布记录台账：链接改在台账里输入再保存，不再弹 window.prompt
// 做法和 click-smoke 一样：vm 里加载 client.js，用假 React 直接挂 PublishPage，
// 但这里让 useState 真正保存值并支持重渲染，才能点完「发布记录」再点「保存链接」。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

// PublishPage 前三个 useState 的顺序：view / loadError / drafts。
// 布局变化时这里会最先炸，报错里写了怎么改。
const CELL_VIEW = 0
const CELL_DRAFTS = 2

const platforms = [
  {
    id: 'xiaohongshu', label: '小红书', summary: '3:4 封面', composeUrl: 'https://creator.xiaohongshu.com',
    title: { max: 20 }, body: { max: 1000 }, tags: { max: 10 }, comment: { max: 1000 },
    cover: { width: 1080, height: 1440 }, video: { maxSecs: 300 },
  },
  { id: 'x', label: 'X', summary: '280 加权', composeUrl: 'https://x.com/compose', text: { maxWeighted: 280 }, thread: { maxPosts: 5 }, video: { maxSecs: 140 } },
  { id: 'youtube', label: 'YouTube', summary: '长解说', composeUrl: 'https://studio.youtube.com', title: { max: 100 }, description: { max: 5000 }, tags: { max: 15, maxChars: 500 }, cover: { width: 1280, height: 720 } },
]

function makeView() {
  return {
    schemaVersion: 1,
    ruleVersion: '2026-12-01',
    targets: ['xiaohongshu'],
    platforms,
    checks: [],
    blocking: 0,
    canExport: true,
    counts: {},
    copyTexts: {},
    cards: [],
    clip: null,
    revisions: [],
    youtubeChapters: [],
    cover: { path: 'covers/xhs.png', width: 1080, height: 1440 },
    coverYoutube: null,
    video: { path: 'renders/final.mp4' },
    variants: {
      xiaohongshu: { title: '玄武门那一夜', body: '正文', tags: ['等等'], comment: '' },
      x: { posts: ['主帖'], alteredContent: true },
      youtube: { title: '玄武门', description: '', tags: [], alteredContent: false },
    },
    exports: [
      { at: '2026-11-30T10:00:00.000Z', stamp: '2026-11-30-1000', dir: 'exports/2026-11-30-1000', targets: ['xiaohongshu'] },
    ],
    records: [{ platform: 'xiaohongshu', status: 'pending', url: '', note: '', at: '2026-11-30T10:00:00.000Z' }],
  }
}

function makeItem() {
  return {
    id: 'bk_test', title: '玄武门', language: 'zh', task: null, render: { path: 'renders/final.mp4' },
    stages: [], settings: {},
  }
}

function labelOf(children) {
  const flat = Array.isArray(children) ? children : [children]
  for (const child of flat.flat()) {
    if (typeof child === 'string' || typeof child === 'number') return String(child)
    if (child && typeof child === 'object' && child.children) {
      const nested = labelOf(child.children)
      if (nested) return nested
    }
  }
  return ''
}

function collect(node, out, depth = 0) {
  if (depth > 400) throw new Error('渲染层级过深')
  if (node === null || node === undefined || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') { out.text.push(String(node)); return out }
  if (Array.isArray(node)) { for (const child of node) collect(child, out, depth + 1); return out }
  if (typeof node !== 'object') return out
  const { type, props = {}, children } = node
  if (typeof type === 'function') { collect(type({ ...props, children }), out, depth + 1); return out }
  const label = labelOf(children)
  if (typeof props.onClick === 'function') out.actions.push({ label, run: props.onClick })
  if (typeof props.onChange === 'function') out.changes.push({ label, placeholder: props.placeholder, run: props.onChange })
  collect(children, out, depth + 1)
  return out
}

function mount({ view, drafts }) {
  const posts = []
  const cells = []
  let cursor = 0
  let dirty = false
  let definition

  class Component {
    constructor(props) { this.props = props; this.state = {} }
    setState(partial) { this.state = { ...this.state, ...(typeof partial === 'function' ? partial(this.state) : partial) } }
  }
  Component.prototype.isReactComponent = {}

  const React = {
    Component,
    Fragment: 'fragment',
    createElement(type, props, ...children) { return { type, props: props ?? {}, children } },
    useState(init) {
      const index = cursor++
      if (!(index in cells)) cells[index] = { value: typeof init === 'function' ? init() : init }
      const cell = cells[index]
      return [cell.value, next => {
        cell.value = typeof next === 'function' ? next(cell.value) : next
        dirty = true
      }]
    },
    useEffect() {},
    useRef(value) { return { current: value } },
    useMemo(fn) { return fn() },
    useCallback(fn) { return fn },
    useLayoutEffect() {},
    useContext() { return {} },
  }

  const sandbox = {
    window: {
      __ModuleLoader__: { load(next) { definition = next } },
      // 台账改完链接后不该再走 prompt；真弹了就让测试直接失败
      prompt() { throw new Error('发布页不该再弹 window.prompt，链接请填进发布记录台账') },
    },
    document: {
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, select() {}, remove() {} }),
      body: { appendChild() {}, removeChild() {} },
      execCommand: () => true,
      activeElement: null,
    },
    console,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async (url, options) => {
      posts.push({ url: String(url), body: options?.body ? JSON.parse(options.body) : null })
      return { ok: true, status: 200, json: async () => ({ publish: makeView() }) }
    },
  }

  vm.runInNewContext(source, sandbox)
  const plugin = definition.factory(() => React)
  const PublishPage = plugin.__test?.PublishPage
  assert.ok(PublishPage, 'client.js 需要在 __test 里导出 PublishPage')

  // 首屏不跑 useEffect（假 React 是空实现），直接把 view/drafts 塞进已知的 state 位置
  cells[CELL_VIEW] = { value: view }
  cells[CELL_DRAFTS] = { value: drafts }

  const props = {
    item: makeItem(), data: { settings: {} }, busy: null,
    notice: null, onAction() {}, onReload() {}, onGoTab() {},
  }

  let tree
  const render = () => { cursor = 0; tree = PublishPage(props) }
  const flush = () => {
    render()
    for (let guard = 0; dirty && guard < 10; guard++) { dirty = false; render() }
    const out = collect(tree, { text: [], actions: [], changes: [] })
    return { text: out.text.join(''), actions: out.actions, changes: out.changes }
  }

  return { flush, posts }
}

test('发布页：预览 + 字段计数渲染在输入框旁', () => {
  const ui = mount({
    view: makeView(),
    drafts: { xiaohongshu: { title: '玄武门那一夜', body: '正文', tags: ['等等'], comment: '' } },
  })
  const { text } = ui.flush()

  assert.match(text, /发布前预览/, '状态位置变了：CELL_VIEW / CELL_DRAFTS 需要重新对齐 PublishPage 的 useState 顺序')
  assert.match(text, /玄武门那一夜/)
  assert.match(text, /#等等/)
  // 字段旁计数：标题 6/20、正文 2/1000、话题 1/10（旧实现只在卡片头汇总）
  assert.match(text, /6\/20/)
  assert.match(text, /2\/1000/)
  assert.match(text, /1\/10/)
})

test('发布页：台账里填链接、保存、标记发布，全程不弹 prompt', async () => {
  const ui = mount({
    view: makeView(),
    drafts: { xiaohongshu: { title: '玄武门那一夜', body: '正文', tags: ['等等'], comment: '' } },
  })

  let { actions } = ui.flush()
  const ledgerTab = actions.find(row => row.label.startsWith('发布记录'))
  assert.ok(ledgerTab, '找不到「发布记录」页签')

  ledgerTab.run()
  const afterSwitch = ui.flush()
  assert.match(afterSwitch.text, /发布记录/)
  assert.match(afterSwitch.text, /导出历史/)
  assert.match(afterSwitch.text, /exports\/2026-11-30-1000/)

  const linkInput = afterSwitch.changes.find(row => String(row.placeholder ?? '').includes('作品链接'))
  assert.ok(linkInput, '找不到台账里的作品链接输入框')
  linkInput.run({ target: { value: 'https://www.xiaohongshu.com/explore/abc' } })
  const afterTyping = ui.flush()

  const save = afterTyping.actions.find(row => row.label === '保存链接')
  assert.ok(save, '找不到「保存链接」按钮')
  await save.run()
  const afterSave = ui.flush()

  assert.equal(ui.posts.length, 1)
  assert.match(ui.posts[0].url, /\/sound-picture-desk\/publish\/record$/)
  // 保存链接不传 status：服务端保留现有发布状态，避免并发时把已发布回退成待发布
  assert.deepEqual(ui.posts[0].body, {
    id: 'bk_test',
    platform: 'xiaohongshu',
    url: 'https://www.xiaohongshu.com/explore/abc',
  })
  assert.match(afterSave.text, /作品链接已保存/)

  const mark = afterSave.actions.find(row => row.label === '标记已发布')
  assert.ok(mark, '找不到「标记已发布」按钮')
  await mark.run()
  assert.equal(ui.posts.length, 2)
  assert.equal(ui.posts[1].body.status, 'published')
  assert.equal(ui.posts[1].body.url, 'https://www.xiaohongshu.com/explore/abc')
})
