// 渲染冒烟：真的调用每个阶段的组件函数，抓「引用了别的函数里的变量」这类
// 只有浏览器里才会炸的错误——之前稿子页就是这么把整个面板弄白屏的。
//
// 不引入 jsdom：组件树只在内存里展开，不做 DOM 操作。宿主元素（div/span/img）
// 只当容器继续往下走，函数组件则真的执行。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

const PICKED_STATE_INDEX = 1
const STAGES = ['idea', 'scripted', 'anchors', 'voiced', 'imaged', 'rendered', 'publish']

/** 迷你 React：createElement 只造节点，渲染时真的调用函数组件。 */
function makeReact({ firstState } = {}) {
  let stateCalls = 0
  class Component {
    constructor(props) { this.props = props; this.state = {} }
    setState(partial) {
      this.state = { ...this.state, ...(typeof partial === 'function' ? partial(this.state) : partial) }
    }
  }
  // React 用它区分 class 组件与函数组件
  Component.prototype.isReactComponent = {}
  const React = {
    Component,
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
    },
    useState(init) {
      const index = stateCalls++
      // Project 的第 1 个 useState 是 picked（第 0 个是 stopping）：
      // 用它把每个阶段都渲染一遍，否则永远只落到 defaultTab 那一页。
      if (index === PICKED_STATE_INDEX && firstState !== undefined) return [firstState, () => {}]
      return [typeof init === 'function' ? init() : init, () => {}]
    },
    useEffect() {},
    useRef(value) { return { current: value } },
    useMemo(fn) { return fn() },
    useCallback(fn) { return fn },
  }
  return { React, resetStates() { stateCalls = 0 } }
}

function loadPlugin(options) {
  let definition
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load(next) { definition = next } } },
    document: { querySelectorAll: () => [], querySelector: () => null },
    console,
  })
  const { React, resetStates } = makeReact(options)
  const plugin = definition.factory(() => React)
  return { plugin, resetStates }
}

/** 把节点树展开到底：函数组件真的执行，宿主元素只递归 children。 */
function render(node, depth = 0, stats = { calls: 0, components: 0 }) {
  stats.calls += 1
  if (depth > 400) throw new Error('渲染层级过深（可能有循环组件）')
  if (node === null || node === undefined || typeof node === 'boolean') return
  if (typeof node === 'string' || typeof node === 'number') return
  if (Array.isArray(node)) {
    for (const item of node) render(item, depth + 1, stats)
    return
  }
  if (typeof node !== 'object') return
  const { type, props, children } = node
  if (typeof type === 'function') {
    stats.components += 1
    const isClass = Boolean(type.prototype?.isReactComponent)
    const out = isClass
      ? new type({ ...props, children }).render()
      : type({ ...props, children })
    render(out, depth + 1, stats)
    return
  }
  render(children, depth + 1, stats)
}

const settings = {
  width: 1080, height: 1920, visualStyle: 'cinematic', voice: '白桦', tone: 'storyteller',
  segmentSeconds: 20, imageWidth: 1024, imageHeight: 1792, kenBurns: false, motion: 'none',
  grade: 'none', transition: 'none', intro: 'none', burnSubtitles: false, coverInVideo: true,
  renderWorkers: 0, theme: 'warm', imageEndpoint: '', imageModel: '', ttsEndpoint: '', ttsModel: '',
}

const data = {
  settings,
  stages: STAGES.map(id => ({ id, label: id })),
  engines: [],
  styles: [{ id: 'cinematic', label: '电影写实' }, { id: 'flatStory', label: '扁平插画' }],
  chat: [],
  cpuCores: 8,
  trashCount: 0,
  trashDays: 7,
  items: [],
}

function makeItem(overrides = {}) {
  const segments = [0, 1, 2].map(idx => ({
    id: `seg${idx}`, idx, text: `第 ${idx + 1} 段旁白`,
    imagePrompt: 'a scene', imagePath: idx === 0 ? 'images/s001.png' : null,
    imageAt: null, imageLocked: false, candidates: [], audioPath: null, audioSecs: 0,
    lastPrompt: null, imageSize: null, error: null,
  }))
  return {
    id: 'bk_test', title: '测试项目', topic: '测试主题', angle: '',
    segments,
    counts: { segments: segments.length, voiced: 0, imaged: 1 },
    totalSecs: 60,
    settings: {},
    samples: {},
    anchors: [],
    shotPreview: null,
    task: null,
    render: null,
    log: [],
    ...overrides,
  }
}

const baseProps = { busy: false, notice: null, onAction() {}, onReload() {}, onSettings() {} }

test('七个阶段都能渲染出来，不抛错', () => {
  for (const stage of STAGES) {
    const { plugin, resetStates } = loadPlugin({ firstState: stage })
    const { Project } = plugin.__test
    assert.equal(typeof Project, 'function', 'Project 要导出给测试')
    resetStates()
    const stats = { calls: 0, components: 0 }
    assert.doesNotThrow(() => {
      render({ type: Project, props: { item: makeItem(), data, ...baseProps }, children: [] }, 0, stats)
    }, `阶段 ${stage} 渲染失败`)
    // 防空跑：真渲染过的树至少会展开出几十个节点和若干子组件
    assert.ok(stats.components >= 3, `阶段 ${stage} 只渲染了 ${stats.components} 个组件，树没展开`)
    assert.ok(stats.calls > 15, `阶段 ${stage} 只渲染了 ${stats.calls} 个节点`)
  }
})

test('空项目（没稿子、没图）也不崩', () => {
  const empty = makeItem({
    segments: [], counts: { segments: 0, voiced: 0, imaged: 0 }, shotPreview: null,
  })
  for (const stage of STAGES) {
    const { plugin, resetStates } = loadPlugin({ firstState: stage })
    resetStates()
    assert.doesNotThrow(() => {
      render({ type: plugin.__test.Project, props: { item: empty, data, ...baseProps }, children: [] })
    }, `空项目在 ${stage} 阶段崩了`)
  }
})

test('跑任务中、带错误、带分镜预览的状态都不崩', () => {
  const busyItem = makeItem({
    task: { kind: 'shots-preview', running: true, done: 1, total: 5, message: '切镜头…' },
    shotPreview: {
      at: '2026-11-30T00:00:00.000Z',
      rows: [{ segIdx: 0, text: '第 1 段', missing: false, shots: [
        { text: '片段', shot: 'wide', desc: '画面', prompt: 'Subject: 画面', reuse: false },
        { text: '评论', shot: 'close', desc: '沿用', prompt: '沿用', reuse: true },
      ] }],
    },
  })
  for (const stage of STAGES) {
    const { plugin, resetStates } = loadPlugin({ firstState: stage })
    resetStates()
    assert.doesNotThrow(() => {
      render({ type: plugin.__test.Project, props: { item: busyItem, data, ...baseProps }, children: [] })
    }, `${stage} 阶段在跑任务时崩了`)
  }
})
