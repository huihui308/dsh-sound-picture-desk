// 点击冒烟：把每个阶段渲染出来的按钮/链接的 onClick 都点一遍，
// 抓「点了抛错」和「点了什么都不做」两类问题。
// goTab 那种查错类名导致静默失效的，就靠这里兜住。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
const PICKED_STATE_INDEX = 1
const STAGES = ['idea', 'scripted', 'anchors', 'voiced', 'imaged', 'rendered', 'publish']

function loadPlugin({ firstState, onFetch, onQuery } = {}) {
  let stateCalls = 0
  const pickedWrites = []
  let definition
  const clicked = []
  class Component {
    constructor(props) { this.props = props; this.state = {} }
    setState(partial) {
      this.state = { ...this.state, ...(typeof partial === 'function' ? partial(this.state) : partial) }
    }
  }
  Component.prototype.isReactComponent = {}
  const React = {
    Component,
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) { return { type, props: props ?? {}, children } },
    useState(init) {
      const index = stateCalls++
      if (index === PICKED_STATE_INDEX && firstState !== undefined) {
        // 阶段切换走的是 onGoTab = setPicked，记下它被设成了哪一页
        return [firstState, next => pickedWrites.push(next)]
      }
      return [typeof init === 'function' ? init() : init, () => {}]
    },
    useEffect() {},
    useRef(value) { return { current: value } },
    useMemo(fn) { return fn() },
    useCallback(fn) { return fn },
  }
  // 假 DOM：阶段条按钮在这里被「点」到，goTab 走的就是这条路
  const fakeButton = { click() { clicked.push('stage'); onQuery?.() } }
  const document = {
    querySelectorAll: () => [fakeButton],
    querySelector: () => fakeButton,
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(next) { definition = next } } },
    document,
    console,
    fetch: async (url, options) => {
      onFetch?.(String(url), options)
      return {
        ok: true,
        status: 200,
        json: async () => ({ task: null, item: null, items: [] }),
      }
    },
    setTimeout,
    clearTimeout,
  }
  vm.runInNewContext(source, sandbox)
  const plugin = definition.factory(() => React)
  return { plugin, reset() { stateCalls = 0 }, clicked, pickedWrites }
}

/** 渲染并把每个节点的 onClick 收集起来。 */
function renderCollect(node, handlers = [], depth = 0) {
  if (depth > 400) throw new Error('渲染层级过深')
  if (node === null || node === undefined || typeof node === 'boolean') return handlers
  if (typeof node === 'string' || typeof node === 'number') return handlers
  if (Array.isArray(node)) {
    for (const item of node) renderCollect(item, handlers, depth + 1)
    return handlers
  }
  if (typeof node !== 'object') return handlers
  const { type, props, children } = node
  if (typeof type === 'function') {
    const isClass = Boolean(type.prototype?.isReactComponent)
    const out = isClass ? new type({ ...props, children }).render() : type({ ...props, children })
    renderCollect(out, handlers, depth + 1)
    return handlers
  }
  if (typeof props.onClick === 'function') {
    // 文本在节点的 children 上（createElement 把可变参数存在节点里），不在 props 里
    handlers.push({ label: labelOf(children, props), handler: props.onClick })
  }
  renderCollect(children, handlers, depth + 1)
  return handlers
}

function labelOf(children, props) {
  const flat = Array.isArray(children) ? children : [children]
  const text = flat.find(k => typeof k === 'string')
  return String(text ?? props['aria-label'] ?? props.className ?? '未命名').slice(0, 24)
}

const settings = {
  width: 1080, height: 1920, visualStyle: 'cinematic', voice: '白桦', tone: 'storyteller',
  segmentSeconds: 20, imageWidth: 1152, imageHeight: 2048, kenBurns: false, motion: 'none', shotMode: 'sentence',
  grade: 'none', transition: 'none', intro: 'none', burnSubtitles: false, coverInVideo: true,
  renderWorkers: 0, theme: 'warm', imageEndpoint: '', imageModel: '', ttsEndpoint: '', ttsModel: '',
}
const data = {
  settings,
  stages: STAGES.map(id => ({ id, label: id })),
  engines: [],
  styles: [{ id: 'cinematic', label: '电影写实' }],
  structures: [
    { id: 'entireHistory', label: '通史压缩', note: '一条时间线讲完' },
    { id: 'ordeal', label: '第二人称流程', note: '跟着你走完一场流程' },
    { id: 'dailyLife', label: '日常史', note: '一天怎么过' },
    { id: 'thesis', label: '论点驱动', note: '先立论再给证据' },
    { id: 'povLadder', label: 'POV 阶梯', note: '等级阶梯' },
  ],
  chat: [], cpuCores: 8, trashCount: 0, trashDays: 7, items: [],
}

function makeItem() {
  const segments = [0, 1].map(idx => ({
    id: `seg${idx}`, idx, text: `第 ${idx + 1} 段`, imagePrompt: 'a scene',
    imagePath: idx === 0 ? 'images/s001.png' : null, imageAt: null, imageLocked: false,
    candidates: [], audioPath: null, audioSecs: 0, lastPrompt: null, imageSize: null, error: null,
    shots: idx === 0
      ? [{ id: 'sh1', idx: 0, text: '第一句。', prompt: 'a scene', imagePath: 'images/s001.png', imageAt: null, imageSize: null, error: null }]
      : [],
  }))
  return {
    id: 'bk_test', title: '测试项目', topic: '测试主题', angle: '', segments,
    counts: { segments: segments.length, voiced: 0, imaged: 1, shots: 1, imageTotal: 3, imageDone: 2 }, totalSecs: 60,
    settings: {}, samples: {}, anchors: [], shotPreview: null, task: null, render: null, log: [],
  }
}

function makeLongItem() {
  const item = makeItem()
  return {
    ...item,
    format: 'long',
    targetMinutes: 18,
    outline: {
      title: '测试长片',
      angle: '',
      structure: 'entireHistory',
      warnings: [],
      coldOpen: { title: '冷开场', seconds: 25, beats: ['一个反常识结论'] },
      generatedAt: new Date().toISOString(),
      chapters: Array.from({ length: 6 }, (_, i) => ({
        title: `第 ${i + 1} 章`,
        seconds: 90,
        beats: ['事实一'],
      })),
    },
    settings: { format: 'long', structure: 'entireHistory' },
    counts: { ...item.counts, segments: 0, voiced: 0, imaged: 0 },
    segments: [],
  }
}

function makeDerivedItem() {
  const item = makeLongItem()
  return {
    ...item,
    language: 'en',
    derivedFrom: 'bk_source',
    derivedMode: 'sharedShots',
    shotPlanCount: 2,
    counts: { ...item.counts, segments: 1, voiced: 0, imaged: 1, imageTotal: 2, imageDone: 2 },
    segments: [{
      id: 'seg_d1', idx: 0, text: 'Line one. Line two.', imagePrompt: '',
      imagePath: 'images/s001-1.png', imageAt: null, imageLocked: false, candidates: [], audioPath: null, audioSecs: 0, lastPrompt: null, imageSize: null, error: null,
      shots: [
        { id: 'sh_d1', idx: 0, text: 'Line one.', prompt: 'a cell', imagePath: 'images/s001-1.png', imageAt: null, imageSize: null, error: null },
        { id: 'sh_d2', idx: 1, text: 'Line two.', prompt: 'a guard', imagePath: 'images/s001-2.png', imageAt: null, imageSize: null, error: null },
      ],
    }],
  }
}

const baseProps = { busy: false, notice: null, onAction() {}, onReload() {}, onSettings() {} }

for (const stage of STAGES) {
  test(`阶段 ${stage}：每个按钮点下去都不抛错`, async () => {
    const requests = []
    const { plugin, reset } = loadPlugin({ firstState: stage, onFetch: url => requests.push(url) })
    reset()
    const handlers = renderCollect({ type: plugin.__test.Project, props: { item: makeItem(), data, ...baseProps }, children: [] })
    assert.ok(handlers.length > 0, '一个可点的东西都没有，说明没渲染到')

    const failures = []
    for (const { label, handler } of handlers) {
      try {
        // 点击可能是 async，等它跑完（fetch 已 mock）
        await handler({ preventDefault() {}, stopPropagation() {}, target: { value: '' } })
      } catch (err) {
        failures.push(`${label}: ${err?.message ?? err}`)
      }
    }
    assert.deepEqual(failures, [], `${stage} 阶段有按钮点了抛错`)
  })
}

test('长解说稿子页：大纲卡渲染且按钮不抛错', async () => {
  const { plugin, reset } = loadPlugin({ firstState: 'scripted' })
  reset()
  const handlers = renderCollect({
    type: plugin.__test.Project,
    props: { item: makeLongItem(), data, ...baseProps },
    children: [],
  })
  assert.ok(handlers.some(row => row.label.includes('保存大纲')), '没渲染出大纲保存按钮')
  const failures = []
  for (const { label, handler } of handlers) {
    try {
      await handler({ preventDefault() {}, stopPropagation() {}, target: { value: '' } })
    } catch (err) {
      failures.push(`${label}: ${err?.message ?? err}`)
    }
  }
  assert.deepEqual(failures, [])
})

test('派生项目稿子页：共用分镜编辑器渲染且按钮不抛错', async () => {
  const { plugin, reset } = loadPlugin({ firstState: 'scripted' })
  reset()
  const handlers = renderCollect({
    type: plugin.__test.Project,
    props: { item: makeDerivedItem(), data, ...baseProps },
    children: [],
  })
  assert.ok(handlers.some(row => row.label.includes('按镜写稿') || row.label.includes('重新按镜写稿')))
  const failures = []
  for (const { label, handler } of handlers) {
    try {
      await handler({ preventDefault() {}, stopPropagation() {}, target: { value: '' } })
    } catch (err) {
      failures.push(`${label}: ${err?.message ?? err}`)
    }
  }
  assert.deepEqual(failures, [])
})

test('选题池：顶部体裁卡渲染且按钮不抛错', async () => {
  const { plugin, reset } = loadPlugin({ firstState: 'scripted' })
  reset()
  const handlers = renderCollect({
    type: plugin.__test.IdeasView,
    props: { data, onUse() {} },
    children: [],
  })
  assert.ok(handlers.some(row => row.label.includes('长解说')), '没渲染出长解说体裁卡')
  assert.ok(handlers.some(row => row.label.includes('系列')), '没渲染出系列体裁卡')
  const failures = []
  for (const { label, handler } of handlers) {
    try {
      await handler({ preventDefault() {}, stopPropagation() {}, target: { value: '' } })
    } catch (err) {
      failures.push(`${label}: ${err?.message ?? err}`)
    }
  }
  assert.deepEqual(failures, [])
})

test('阶段跳转真的会触发（goTab 不能静默失效）', async () => {
  const { plugin, reset, clicked, pickedWrites } = loadPlugin({ firstState: 'voiced' })
  reset()
  const handlers = renderCollect({ type: plugin.__test.Project, props: { item: makeItem(), data, ...baseProps }, children: [] })
  const jump = handlers.find(row => row.label.includes('去分镜图'))
  assert.ok(jump, '没找到「去分镜图出画面」按钮')
  await jump.handler({ preventDefault() {}, stopPropagation() {} })
  // 正路是 onGoTab('imaged')；DOM 点击是兜底。两条至少有一条真的发生了。
  const switched = pickedWrites.includes('imaged')
  assert.ok(switched || clicked.length > 0,
    `「去分镜图」点了之后既没切状态也没点按钮——静默失效（pickedWrites=${JSON.stringify(pickedWrites)}, clicked=${clicked.length}）`)
})
