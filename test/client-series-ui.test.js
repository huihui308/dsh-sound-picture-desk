import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

function loadPlugin() {
  let definition
  class Component {
    constructor(props) { this.props = props; this.state = {} }
    setState(partial) { this.state = { ...this.state, ...(typeof partial === 'function' ? partial(this.state) : partial) } }
  }
  Component.prototype.isReactComponent = {}
  const React = {
    Component,
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) { return { type, props: props ?? {}, children } },
    useState(init) { return [typeof init === 'function' ? init() : init, () => {}] },
    useEffect() {},
    useRef(value) { return { current: value } },
    useMemo(fn) { return fn() },
    useCallback(fn) { return fn },
  }
  const document = {
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {},
    body: { style: {} },
  }
  const sandbox = {
    window: { __ModuleLoader__: { load(next) { definition = next } } },
    document,
    console,
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
    setTimeout,
    clearTimeout,
  }
  vm.runInNewContext(source, sandbox)
  return definition.factory(() => React).__test
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  if (typeof node !== 'object') return ''
  if (typeof node.type === 'function') return textOf(node.type(node.props, ...node.children))
  return textOf(node.children)
}

const series = {
  id: 'sr_1',
  name: '机器来了以后',
  brief: '机器出现后，消失的是什么？',
  motif: '手、工具与机器',
  language: 'zh',
  format: 'long',
  targetMinutes: 14,
  structure: 'thesis',
  segmentSeconds: 90,
  visualStyle: 'flatExplain',
  width: 1920,
  height: 1080,
}

const episodes = [
  {
    id: 'bk_2', title: '第二集', topic: '第二集', seriesId: 'sr_1', episodeNo: 2,
    stageLabel: '稿子', counts: { segments: 0, voiced: 0, imaged: 0 }, totalSecs: 0,
    settings: {}, segments: [], render: null, task: null, language: 'zh',
  },
  {
    id: 'bk_1', title: '第一集', topic: '第一集', seriesId: 'sr_1', episodeNo: 1,
    stageLabel: '成片', counts: { segments: 1, voiced: 1, imaged: 1 }, totalSecs: 60,
    settings: {}, segments: [], render: { path: 'renders/a.mp4', secs: 60 }, task: null, language: 'zh',
  },
]

const standalone = {
  id: 'bk_3', title: '单条项目', topic: '单条项目',
  stageLabel: '选题', counts: { segments: 0, voiced: 0, imaged: 0 }, totalSecs: 0,
  settings: {}, segments: [], render: null, task: null, language: 'zh',
}

test('HomeView：系列与单条项目分区，两个新建入口', () => {
  const { HomeView } = loadPlugin()
  assert.equal(typeof HomeView, 'function', 'client.js 需要导出 __test.HomeView')
  const text = textOf(HomeView({
    series: [series],
    items: [...episodes, standalone],
    onOpen: () => {},
    onOpenSeries: () => {},
    onCreate: () => {},
    onCreateSeries: () => {},
    onDelete: () => {},
  }))
  assert.match(text, /机器来了以后/)
  assert.match(text, /新建单条/)
  assert.match(text, /新建系列/)
  assert.match(text, /单条项目/)
  assert.doesNotMatch(text, /第二集.*单条项目.*第一集/, '系列分集不能混进单条项目墙')
})

test('SeriesView：按 episodeNo 排序并显示添加、导入和设置', () => {
  const { SeriesView } = loadPlugin()
  assert.equal(typeof SeriesView, 'function', 'client.js 需要导出 __test.SeriesView')
  const text = textOf(SeriesView({
    series,
    episodes,
    standalone: [standalone],
    onOpen: () => {},
    onAddEpisode: () => {},
    onAttach: () => {},
    onEditSeries: () => {},
    onBack: () => {},
  }))
  assert.match(text, /添加一集/)
  assert.match(text, /导入已有项目/)
  assert.match(text, /系列设置/)
  assert.ok(text.indexOf('第一集') < text.indexOf('第二集'), '分集应按 episodeNo 排序')
})

test('SeriesDialog：系列名与默认设置可见', () => {
  const { SeriesDialog } = loadPlugin()
  assert.equal(typeof SeriesDialog, 'function', 'client.js 需要导出 __test.SeriesDialog')
  const text = textOf(SeriesDialog({
    initial: series,
    styles: [{ id: 'flatExplain', label: '扁平解说' }],
    structures: [{ id: 'thesis', label: '论点驱动', note: '先立论再给证据' }],
    onSave: () => {},
    onClose: () => {},
  }))
  assert.match(text, /系列名/)
  assert.match(text, /一句话格式/)
  assert.match(text, /默认时长/)
  assert.match(text, /保存系列/)
})

test('NewDialog：从系列进入时预填系列默认值', () => {
  const { NewDialog } = loadPlugin()
  assert.equal(typeof NewDialog, 'function', 'client.js 需要导出 __test.NewDialog')
  const text = textOf(NewDialog({
    initialSeries: series,
    styles: [{ id: 'flatExplain', label: '扁平解说' }],
    structures: [{ id: 'thesis', label: '论点驱动', note: '先立论再给证据' }],
    onClose: () => {},
    onCreate: () => {},
  }))
  assert.match(text, /添加分集 · 机器来了以后/)
  assert.match(text, /14 分/)
  assert.match(text, /论点驱动/)
  assert.match(text, /16:9 横屏/)
})
