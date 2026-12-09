import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')

function loadPlugin(options = {}) {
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
    fetch: options.fetch ?? (async () => ({ ok: true, status: 200, json: async () => ({}) })),
    setTimeout,
    clearTimeout,
    AbortController,
    AbortSignal,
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

function findNode(node, hit) {
  if (!node || typeof node !== 'object') return null
  if (Array.isArray(node)) {
    for (const one of node) {
      const found = findNode(one, hit)
      if (found) return found
    }
    return null
  }
  if (hit(node)) return node
  return findNode(node.children, hit)
}

const group = {
  id: 'gr_1',
  name: '走到今天',
  brief: '阿里巴巴从 1999 到今天：一个人、一个时代、182 亿。',
  motif: '一张桌子、一笔账',
}

function channel(overrides) {
  return {
    id: 'sr_1',
    name: '走到今天｜B站完整版',
    groupId: 'gr_1',
    platform: 'bilibili',
    brief: group.brief,
    motif: group.motif,
    language: 'zh',
    format: 'long',
    targetMinutes: 14,
    structure: 'thesis',
    segmentSeconds: 90,
    visualStyle: 'flatExplain',
    width: 1920,
    height: 1080,
    ...overrides,
  }
}

const bili = channel({})
const youtube = channel({ id: 'sr_2', name: '走到今天｜YouTube', platform: 'youtube', language: 'en' })

function episode(overrides) {
  return {
    id: 'bk_1',
    title: '第一集',
    topic: '第一集',
    seriesId: 'sr_1',
    episodeNo: 1,
    stageLabel: '成片',
    counts: { segments: 96, voiced: 96, imaged: 96 },
    totalSecs: 862,
    settings: { width: 1920, height: 1080 },
    segments: [],
    render: { path: 'renders/a.mp4', secs: 862 },
    task: null,
    language: 'zh',
    ...overrides,
  }
}

const episodes = [
  episode({ id: 'bk_2', title: '第二集', episodeNo: 2, seriesId: 'sr_2', language: 'en', render: null, stageLabel: '稿子', counts: { segments: 0 }, totalSecs: 0 }),
  episode({}),
]

const standalone = {
  id: 'bk_3', title: '单条项目', topic: '单条项目',
  stageLabel: '选题', counts: { segments: 0, voiced: 0, imaged: 0 }, totalSecs: 0,
  settings: {}, segments: [], render: null, task: null, language: 'zh',
}

test('seriesGroupsView：按题目归并通道，未归组的通道单独成行', () => {
  const { seriesGroupsView } = loadPlugin()
  const ungrouped = channel({ id: 'sr_3', name: '零散一条', groupId: '', platform: 'xiaohongshu' })
  const views = seriesGroupsView([group], [bili, youtube, ungrouped], episodes)
  assert.equal(views.length, 2)
  assert.equal(views[0].id, 'gr_1')
  assert.equal(views[0].channels.length, 2)
  assert.equal(views[0].channels[0].series.platform, 'bilibili', '通道按平台固定顺序排')
  assert.equal(views[0].channels[0].episodes.length, 1)
  assert.equal(views[1].id, 'solo:sr_3')
  assert.equal(views[1].group, null)
})

test('seriesGroupsView：新建的空系列也出现，方便接着加通道', () => {
  const { seriesGroupsView } = loadPlugin()
  const empty = { id: 'gr_9', name: '还没开题的系列', brief: '', motif: '' }
  const views = seriesGroupsView([empty], [], [])
  assert.equal(views.length, 1)
  assert.equal(views[0].channels.length, 0)
})

test('HomeView：系列卡带通道徽章，未归组单独一段', () => {
  const { HomeView } = loadPlugin()
  const text = textOf(HomeView({
    groups: [group],
    series: [bili, youtube],
    items: [...episodes, standalone],
    onOpen: () => {},
    onOpenGroup: () => {},
    onCreate: () => {},
    onCreateGroup: () => {},
    onPublish: () => {},
  }))
  assert.match(text, /我的作品/)
  assert.match(text, /走到今天/)
  assert.match(text, /B站/)
  assert.match(text, /YouTube/)
  assert.match(text, /未归组/)
  assert.match(text, /单条项目/)
  assert.match(text, /新建单条/)
  assert.match(text, /新建系列/)
})

test('GroupView：通道分区、规格可见，分集按 episodeNo 排序', () => {
  const { seriesGroupsView, GroupView } = loadPlugin()
  const view = seriesGroupsView([group], [bili, youtube], episodes)[0]
  const text = textOf(GroupView({
    view,
    onOpen: () => {},
    onPublish: () => {},
    onBack: () => {},
    onAddEpisode: () => {},
    onAddChannel: () => {},
    onEdit: () => {},
    onEditChannel: () => {},
  }))
  assert.match(text, /通道/)
  assert.match(text, /16:9/)
  assert.match(text, /中文/)
  assert.match(text, /14 分钟/)
  assert.match(text, /加通道/)
  assert.match(text, /系列设定/)
  assert.match(text, /母题/)
  assert.ok(text.indexOf('EP 01') < text.indexOf('EP 02'), '分集应按 episodeNo 排序')
  // 外面这层壳就是「系列」：系列名在壳头，通道在壳里
  const shell = findNode(GroupView({
    view,
    onOpen: () => {}, onPublish: () => {}, onBack: () => {},
    onAddEpisode: () => {}, onAddChannel: () => {}, onEdit: () => {}, onEditChannel: () => {},
  }), node => node.props?.className === 'sd-shell')
  assert.ok(shell, '系列页应有 sd-shell 外壳')
  const shellText = textOf(shell)
  assert.match(shellText, /走到今天/, '系列名要出现在外壳里')
  assert.match(shellText, /B站完整版/)
  assert.match(shellText, /系列设定/)
})

test('SeriesDialog：带系列进来时是「加一条通道」并预填系列名', () => {
  const { SeriesDialog } = loadPlugin()
  const text = textOf(SeriesDialog({
    groupContext: group,
    styles: [{ id: 'flatExplain', label: '扁平解说' }],
    structures: [{ id: 'thesis', label: '论点驱动', note: '先立论再给证据' }],
    onSave: () => {},
    onClose: () => {},
  }))
  assert.match(text, /加一条通道/)
  assert.match(text, /发布通道/)
  assert.match(text, /小红书/)
  assert.match(text, /通道名/)
  assert.match(text, /默认画幅/)
  assert.match(text, /默认语言/)
})

test('GroupDialog：只写题级字段，不出现尺寸和时长', () => {
  const { GroupDialog } = loadPlugin()
  const text = textOf(GroupDialog({
    initial: group,
    onSave: () => {},
    onClose: () => {},
  }))
  assert.match(text, /系列名/)
  assert.match(text, /母题/)
  assert.match(text, /保存系列/)
  assert.doesNotMatch(text, /默认画幅/)
  assert.doesNotMatch(text, /默认时长/)
})
