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
    window: { __ModuleLoader__: { load(next) { definition = next } }, confirm: () => true },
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

// ---------------------------------------------------------------------------
// 有状态挂载：hooks 按调用顺序存槽位，setState 之后重渲染同一棵树。
// 只用于「失败别清表单」「旧响应别盖新题」这类必须看到状态的交互修复，
// 不展开子组件（否则子组件的 hook 槽位会串）。
function mountComponent(name, initialProps, options = {}) {
  let definition
  const slots = []
  let index = 0
  let dirty = false
  let props = initialProps
  const requests = []
  const timers = []
  const intervals = []
  const pass = (fn, deps) => {
    const i = index++
    const prev = slots[i]
    if (prev && deps && prev.deps && deps.length === prev.deps.length && deps.every((row, at) => Object.is(row, prev.deps[at]))) return prev
    const value = fn()
    slots[i] = { deps, value }
    return slots[i]
  }
  const React = {
    Fragment: Symbol('Fragment'),
    Component: class {
      constructor(nextProps) { this.props = nextProps; this.state = {} }
      setState() {}
    },
    createElement(type, nextProps, ...children) { return { type, props: nextProps ?? {}, children } },
    useState(init) {
      const i = index++
      if (!(i in slots)) slots[i] = { value: typeof init === 'function' ? init() : init }
      const slot = slots[i]
      return [slot.value, next => {
        const value = typeof next === 'function' ? next(slot.value) : next
        if (Object.is(value, slot.value)) return
        slot.value = value
        dirty = true
      }]
    },
    useRef(value) {
      const i = index++
      if (!(i in slots)) slots[i] = { current: value }
      return slots[i]
    },
    useEffect(fn, deps) {
      const i = index++
      const prev = slots[i]
      const changed = !prev || !deps || !prev.deps || deps.length !== prev.deps.length || deps.some((row, at) => !Object.is(row, prev.deps[at]))
      if (!changed) return
      if (prev?.cleanup) prev.cleanup()
      slots[i] = { deps }
      const cleanup = fn()
      if (typeof cleanup === 'function') slots[i].cleanup = cleanup
    },
    useMemo(fn, deps) { return pass(fn, deps).value },
    useCallback(fn, deps) {
      const i = index++
      const prev = slots[i]
      if (prev && deps && prev.deps && deps.length === prev.deps.length && deps.every((row, at) => Object.is(row, prev.deps[at]))) return prev.value
      slots[i] = { deps, value: fn }
      return fn
    },
  }
  const sandbox = {
    window: {
      __ModuleLoader__: { load(next) { definition = next } },
      addEventListener() {}, removeEventListener() {},
      confirm: options.confirm ?? (() => true),
    },
    document: {
      querySelectorAll: () => [], querySelector: () => null,
      addEventListener() {}, removeEventListener() {}, body: { style: {} }, activeElement: null,
    },
    console,
    fetch: async (url, init = {}) => {
      requests.push({ url: String(url), init })
      if (options.fetch) return options.fetch(String(url), init)
      return { ok: true, status: 200, json: async () => ({}) }
    },
    setTimeout(fn, ms) { timers.push(ms); return setTimeout(fn, ms) },
    clearTimeout,
    // 轮询用假 interval：用例自己决定什么时候触发，不会在后台一直跑
    setInterval(fn) { intervals.push(fn); return intervals.length },
    clearInterval() {},
    localStorage: { getItem: () => null, setItem() {} },
    AbortController, AbortSignal, URL,
    Audio: class { play() { return Promise.resolve() } },
    FileReader: class {},
  }
  vm.runInNewContext(source, sandbox)
  const plugin = definition.factory(() => React)
  const type = plugin.__test[name]
  if (typeof type !== 'function') throw new Error(`__test.${name} 没有导出，没法挂载`)
  let tree = null
  function render() {
    let guard = 0
    do {
      dirty = false
      index = 0
      tree = type({ ...props })
      guard++
    } while (dirty && guard < 40)
    return tree
  }
  render()
  return {
    render,
    update(next) { props = { ...props, ...next }; return render() },
    requests,
    timers,
    intervals,
    get tree() { return tree },
    nodes() { return walkTree(tree) },
    find(predicate) { return walkTree(tree).find(predicate) },
    text() { return treeText(tree) },
  }
}

function walkTree(node, out = []) {
  if (node === null || node === undefined || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') return out
  if (Array.isArray(node)) { for (const child of node) walkTree(child, out); return out }
  if (typeof node !== 'object') return out
  if (typeof node.type === 'function') return out
  out.push(node)
  for (const child of node.children ?? []) walkTree(child, out)
  return out
}

function treeText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(treeText).join(' ')
  if (typeof node !== 'object' || typeof node.type === 'function') return ''
  return treeText(node.children)
}

const byButton = (mount, label) => mount.find(node => node.type === 'button' && treeText(node).trim() === label)

test('选题生成：超时给到 320 秒，不在 60 秒就 abort 掉服务端还在跑的生成', async () => {
  const mount = mountComponent('IdeasView', { data, onUse() {} })
  const button = mount.find(node => node.type === 'button' && treeText(node).includes('给我'))
  assert.ok(button, '没渲染出生成按钮')
  await button.props.onClick()
  assert.ok(mount.requests.some(row => row.url.includes('/sound-picture-desk/ideas')))
  assert.ok(mount.timers.includes(320_000),
    `选题生成是长任务，超时不能沿用 60 秒默认值（实际定时器：${JSON.stringify(mount.timers)}）`)
})

test('重新生成稿件：已有分段时先确认，取消就一个请求都不发', async () => {
  const item = { ...makeItem(), format: 'short' }
  let confirmed = false
  const actions = []
  const mount = mountComponent('ScriptPage', {
    item, data, busy: false,
    onAction: (path, payload) => actions.push([path, payload]),
    onReload() {}, onGoTab() {},
  }, { confirm: () => confirmed })
  const button = byButton(mount, '生成稿件')
  assert.ok(button, '没渲染出「生成稿件」按钮')
  await button.props.onClick({})
  assert.equal(actions.length, 0, '取消确认后不能覆盖现有分段')
  confirmed = true
  await button.props.onClick({})
  assert.equal(actions.length, 1)
  assert.equal(actions[0][0], 'script')
})

test('参考添加失败：已填的名字和照片不能被清空', async () => {
  const mount = mountComponent('AnchorPage', {
    item: { ...makeItem(), anchors: [] }, data, busy: false,
    onAction() {}, onReload() {},
  }, {
    fetch: async () => ({ ok: false, status: 409, json: async () => ({ error: '正在跑任务，等结束再操作' }) }),
  })
  const open = byButton(mount, '手动添加')
  assert.ok(open, '没渲染出「手动添加」')
  open.props.onClick()
  mount.render()
  const nameInput = () => mount.find(node => node.type === 'input' && String(node.props.placeholder ?? '').startsWith('名字'))
  nameInput().props.onChange({ target: { value: '日军士兵' } })
  mount.render()
  const add = byButton(mount, '添加')
  assert.ok(add, '没渲染出「添加」按钮')
  await add.props.onClick()
  mount.render()
  assert.equal(nameInput().props.value, '日军士兵', '请求失败后表单被清空了，用户只能重填')
  assert.match(mount.text(), /操作失败：正在跑任务/)
})

test('重画失败：修正指令留在输入框里，别让用户重想一遍', async () => {
  const item = makeItem()
  const row = {
    id: 'anc_fail', name: '日军士兵', kind: 'person', source: 'manual',
    desc: '土黄色昭五式军装', keywords: ['日军'], candidates: [], approved: null,
  }
  const mount = mountComponent('AnchorCard', {
    item, row, busy: false, busySlots: new Set(), drawing: false,
    call: async () => false,
    onZoom() {},
  })
  const noteInput = () => mount.find(node => node.type === 'input' && String(node.props.placeholder ?? '').includes('哪里不对'))
  noteInput().props.onChange({ target: { value: '太年轻，甲胄别太亮' } })
  mount.render()
  await byButton(mount, '画一张').props.onClick()
  mount.render()
  assert.equal(noteInput().props.value, '太年轻，甲胄别太亮')

  await noteInput().props.onKeyDown({ key: 'Enter', shiftKey: false, preventDefault() {} })
  mount.render()
  assert.equal(noteInput().props.value, '太年轻，甲胄别太亮')
})

test('新建弹窗：请求没回来时连按回车只建一个项目，输入法选词的 Enter 不提交', async () => {
  let created = 0
  const mount = mountComponent('NewDialog', {
    onClose() {}, onCreate: () => { created++; return new Promise(() => {}) },
    initialTopic: '测试主题', styles: [], structures: [],
  })
  const topicInput = () => mount.find(node => node.type === 'input' && node.props.id === 'sd-topic')
  topicInput().props.onKeyDown({ key: 'Enter', nativeEvent: {}, keyCode: 13, preventDefault() {} })
  topicInput().props.onKeyDown({ key: 'Enter', nativeEvent: {}, keyCode: 13, preventDefault() {} })
  assert.equal(created, 1, '连按回车发了两次 create')

  let composingCreated = 0
  const composing = mountComponent('NewDialog', {
    onClose() {}, onCreate: () => { composingCreated++; return new Promise(() => {}) },
    initialTopic: '测试主题', styles: [], structures: [],
  })
  composing.find(node => node.type === 'input' && node.props.id === 'sd-topic')
    .props.onKeyDown({ key: 'Enter', nativeEvent: { isComposing: true }, keyCode: 13, preventDefault() {} })
  assert.equal(composingCreated, 0, '输入法选词的 Enter 不能拿来建项目')
})

test('音色切到预置后，自定义 voice 输入框跟着同步（失焦不会把旧 id 写回去）', () => {
  const item = { ...makeItem(), samples: { voice: {} }, settings: { voice: 'v1' } }
  const voiceData = {
    ...data,
    settings: { ...data.settings, voice: 'v1' },
    voices: [{ id: 'v1', label: '甲' }, { id: 'v2', label: '乙' }],
    mimoVoices: [{ id: 'v1', label: '甲' }, { id: 'v2', label: '乙' }],
  }
  const mount = mountComponent('VoicePage', {
    item, data: voiceData, busy: false, onAction() {}, onReload() {}, onGoTab() {},
  })
  const input = () => mount.find(node => node.type === 'input' && String(node.props.placeholder ?? '').includes('voice_id'))
  assert.equal(input().props.value, 'v1')
  mount.update({ item: { ...item, settings: { voice: 'v2' } } })
  assert.equal(input().props.value, 'v2', '预置音色换了，输入框还停在上一个自定义 id')
})

test('时长建议：旧题的慢响应不能覆盖新题的默认时长', { timeout: 20_000 }, async () => {  let resolveFirst
  const asked = []
  const mount = mountComponent('NewDialog', {
    onClose() {}, onCreate: async () => {}, initialTopic: '甲题', styles: [], structures: [],
  }, {
    fetch: (url, init) => {
      const topic = JSON.parse(init.body ?? '{}').topic
      asked.push(topic)
      if (topic === '甲题') return new Promise(resolve => { resolveFirst = resolve })
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ minutes: 7, advice: '乙题建议' }) })
    },
  })
  const topicInput = () => mount.find(node => node.type === 'input' && node.props.id === 'sd-topic')
  const minutes = () => mount.find(node => node.type === 'input' && node.props.id === 'sd-minutes')
  await new Promise(resolve => setTimeout(resolve, 1300))
  assert.deepEqual(asked, ['甲题'])
  topicInput().props.onChange({ target: { value: '乙题' } })
  mount.render()
  await new Promise(resolve => setTimeout(resolve, 1300))
  mount.render()
  assert.equal(minutes().props.value, '7')
  resolveFirst({ ok: true, status: 200, json: async () => ({ minutes: 12 }) })
  await new Promise(resolve => setTimeout(resolve, 30))
  mount.render()
  assert.equal(minutes().props.value, '7', '旧题的慢响应把新题默认时长改回 12 了')
})

test('并发请求按槽位计数：先回来的保存不能把还在跑的定稿「解禁」', () => {
  const { bumpBusyCounts } = loadPlugin().plugin.__test
  const counts = new Map()
  assert.equal(bumpBusyCounts(counts, 'save:anc1', 1), true)
  assert.equal(bumpBusyCounts(counts, 'approve:anc2', 1), true)
  // 第一个请求结束：只清自己的槽位
  assert.equal(bumpBusyCounts(counts, 'save:anc1', -1), false)
  assert.equal(counts.has('save:anc1'), false)
  assert.equal(counts.has('approve:anc2'), true, '另一个槽位不能被顺手清掉')
  // 同一槽位重叠两次：先回来的那次仍要保留计数
  assert.equal(bumpBusyCounts(counts, 'save:anc1', 1), true)
  assert.equal(bumpBusyCounts(counts, 'save:anc1', 1), true)
  assert.equal(bumpBusyCounts(counts, 'save:anc1', -1), true)
  assert.equal(counts.get('save:anc1'), 1)
  assert.equal(bumpBusyCounts(counts, 'save:anc1', -1), false)
  assert.equal(counts.has('save:anc1'), false)
})

test('后台刷新失败不清页面；轮询同一时刻只发一个 /state', async () => {
  const stateBody = {
    items: [{ id: 'bk_1', title: '测试项目', segments: [], counts: { segments: 0 }, task: { running: true, kind: 'image' } }],
    series: [], settings: { theme: 'warm' }, engines: [], bgmFiles: [], chat: [],
  }
  let mode = 'fail'
  let release = null
  const mount = mountComponent('StoryDesk', {}, {
    fetch: () => {
      if (mode === 'fail') return Promise.reject(new Error('网断了'))
      if (mode === 'pending') return new Promise(resolve => { release = resolve })
      return Promise.resolve({ ok: true, status: 200, json: async () => stateBody })
    },
  })
  await new Promise(r => setTimeout(r, 10))
  mount.render()
  assert.match(mount.text(), /工作台加载失败：网断了/)

  mode = 'state'
  await byButton(mount, '重试').props.onClick()
  await new Promise(r => setTimeout(r, 10))
  mount.render()
  assert.doesNotMatch(mount.text(), /工作台加载失败/, '加载成功后又显示了错误页')
  assert.ok(mount.intervals.length > 0, '有任务在跑却没启动轮询')

  // 一次轮询还没回来时，下一次 tick 不能再发一个
  mode = 'pending'
  const before = mount.requests.length
  mount.intervals.at(-1)()
  await new Promise(r => setTimeout(r, 5))
  mount.intervals.at(-1)()
  await new Promise(r => setTimeout(r, 5))
  assert.equal(mount.requests.length, before + 1, '上一次 /state 还在飞，轮询又叠了一个')
  release({ ok: true, status: 200, json: async () => stateBody })
  await new Promise(r => setTimeout(r, 10))

  // 已有数据时后台刷新失败：不能整页换成错误页（会清空本地草稿）
  mode = 'fail'
  mount.intervals.at(-1)()
  await new Promise(r => setTimeout(r, 10))
  mount.render()
  assert.doesNotMatch(mount.text(), /工作台加载失败/, '后台轮询偶发失败把整个工作台换成了错误页')
})
