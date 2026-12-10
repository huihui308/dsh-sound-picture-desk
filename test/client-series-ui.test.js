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

/**
 * 和 findNode 一个路子，但会把函数组件先展开再找：
 * 故事行是 StoryRow 组件，不展开的话拿不到它渲染出来的 sd-storyrow 节点。
 */
function findAll(node, hit, out = []) {
  if (node === null || node === undefined || typeof node === 'boolean') return out
  if (typeof node === 'string' || typeof node === 'number') return out
  if (Array.isArray(node)) {
    for (const one of node) findAll(one, hit, out)
    return out
  }
  if (typeof node !== 'object') return out
  if (typeof node.type === 'function') return findAll(node.type(node.props, ...node.children), hit, out)
  if (hit(node)) out.push(node)
  return findAll(node.children, hit, out)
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

// ---- 故事夹具：一个组里三种状态（过审 / 仅 B站 / 待审），外加一个 YouTube 变体 ----
function storyItem(overrides) {
  return {
    id: 'bk_m', title: '母版', topic: '母版',
    stageLabel: '成片', counts: { segments: 10, voiced: 10, imaged: 10 },
    totalSecs: 600, settings: {}, segments: [],
    render: { path: 'renders/m.mp4', secs: 600 },
    task: null, language: 'zh', ...overrides,
  }
}

const masterA = storyItem({ id: 'bk_ma', title: '十一号尸体', storyId: 'st_a' })
const masterB = storyItem({ id: 'bk_mb', title: '印刷术没有杀死抄书匠', storyId: 'st_b' })
const masterC = storyItem({ id: 'bk_mc', title: '阿里巴巴走到今天', storyId: 'st_c', render: null, stageLabel: '稿子' })
const ytVariant = storyItem({ id: 'bk_vyt', title: 'Body No. 11 (EN)', storyId: 'st_a', variantPlatform: 'youtube' })

const stories = [
  { id: 'st_a', groupId: 'gr_1', title: '十一号尸体', masterId: 'bk_ma', approvedAt: '2026-12-09T10:00:00.000Z' },
  { id: 'st_b', groupId: 'gr_1', title: '印刷术没有杀死抄书匠', masterId: 'bk_mb', approvedAt: null },
  { id: 'st_c', groupId: 'gr_1', title: '阿里巴巴走到今天', masterId: 'bk_mc', approvedAt: null },
]

const storyItems = [masterA, masterB, masterC, ytVariant]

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
  assert.match(text, /新建故事/)
  assert.doesNotMatch(text, /＋ 新建系列/, '主页主按钮换成建故事，建系列收进故事弹窗')
  // 没有故事的卡，卡脚也说「几个故事 · 几个平台」，不回落成旧的「N 集」
  assert.match(text, /0 个故事 · 0 个平台/)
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

test('HomeView：系列卡渲染故事行，三态文案与卡脚「几个故事 · 几个平台」', () => {
  const { HomeView } = loadPlugin()
  const text = textOf(HomeView({
    groups: [group],
    series: [bili],
    items: [...episodes, standalone, ...storyItems],
    stories,
    onOpen: () => {},
    onOpenGroup: () => {},
    onOpenStory: () => {},
    onCreate: () => {},
    onCreateStory: () => {},
    onPublish: () => {},
  }))
  // 三个故事的标题都在卡里
  assert.match(text, /十一号尸体/)
  assert.match(text, /印刷术没有杀死抄书匠/)
  assert.match(text, /阿里巴巴走到今天/)
  // 三种状态文案：过审的、只有 B站出片的、还没出片的
  assert.match(text, /母版已过审/)
  assert.match(text, /仅 B站/)
  assert.match(text, /母版待审/)
  // 卡脚：3 个故事，点亮过 bili + yt 两个平台
  assert.match(text, /3 个故事 · 2 个平台/)
  // 头部副标题也换成故事口径
  assert.match(text, /3 个系列|1 个系列/)
  assert.match(text, /3 个故事/)
  // 底部状态条三档：已成片按项目、待审按故事、未开工按还没写稿的项目
  assert.match(text, /● 4 条已成片/)
  assert.match(text, /● 2 条待审/, '两个没过审的故事')
  assert.match(text, /● 2 条未开工/, '还没写稿的项目')
})

test('seriesGroupsView：第 4 参挂 stories，master/variants 从 items 解析', () => {
  const { seriesGroupsView, groupStatsOf } = loadPlugin()
  const views = seriesGroupsView([group], [bili, youtube], [...episodes, ...storyItems], stories)
  assert.equal(views[0].stories.length, 3)
  const first = views[0].stories[0]
  assert.equal(first.master.id, 'bk_ma', 'master 按 masterId 从 items 找')
  assert.equal(first.variants.length, 1)
  assert.equal(first.variants[0].id, 'bk_vyt', '变体 = 同故事下非母版的项目')
  // 母版不在通道里，也要进分集并集，否则卡上的数字会少一半
  const stats = groupStatsOf(views[0])
  assert.ok(stats.episodes.some(item => item.id === 'bk_ma'), '母版计入分集并集')
  assert.ok(stats.episodes.some(item => item.id === 'bk_vyt'), '变体计入分集并集')
  // 未归组的散件通道没有故事
  const solo = seriesGroupsView([], [channel({ id: 'sr_7', name: '零散一条', groupId: '' })], [], stories)
  assert.equal(solo[0].stories.length, 0)
})

test('HomeView：散件列表不再出现故事成员', () => {
  const { HomeView } = loadPlugin()
  const tree = HomeView({
    groups: [group],
    series: [bili],
    items: [...episodes, standalone, ...storyItems],
    stories,
    onOpen: () => {},
    onOpenGroup: () => {},
    onOpenStory: () => {},
    onCreate: () => {},
    onCreateStory: () => {},
    onPublish: () => {},
  })
  const loose = findNode(tree, node => node.props?.className === 'sd-loose')
  assert.ok(loose, '没渲染出散件区')
  const looseText = textOf(loose)
  assert.match(looseText, /单条项目/, '真散件还在')
  assert.doesNotMatch(looseText, /十一号尸体/, '母版不是散件')
  assert.doesNotMatch(looseText, /阿里巴巴走到今天/, '没成片的母版也不是散件')
  assert.doesNotMatch(looseText, /Body No. 11/, '派生变体没有 seriesId，但靠 storyId 滤掉了')
  // 挂了通道的分集已经显示在通道卡里，不能同时又算进「未归组」
  assert.doesNotMatch(looseText, /第一集|第二集/, '散件通道（solo）里的分集不算散件')
})

test('StoryDialog：故事名 / 所属系列 / 母版项目三个字段都在', () => {
  const { StoryDialog } = loadPlugin()
  const text = textOf(StoryDialog({
    groups: [group],
    items: [standalone, masterA],
    stories,
    onSave: () => {},
    onClose: () => {},
  }))
  assert.match(text, /故事名/)
  assert.match(text, /所属系列/)
  assert.match(text, /母版项目/)
  assert.match(text, /新建空白项目/, '默认新建空白母版')
  assert.match(text, /＋ 新建系列…/, '不丢掉建系列的入口')
  assert.match(text, /单条项目/, '没被认领的项目可以当母版')
  assert.doesNotMatch(text, /十一号尸体/, '已被故事认领的项目不再出现在候选里')
})

// ---------------------------------------------------------------------------
// 系列页故事分区：一个已过审故事（母版有成片、有竖版图、2 个已出片的小红书变体）
// + 一个待审故事（没有变体）。storyStates 是 /story list 的 states 形状，
// 喂全了走服务端文案，清空了走前端兜底估算。
// ---------------------------------------------------------------------------

function seriesShot(key, { image = null, vertical = null } = {}) {
  return {
    id: `sh_${key}`, idx: 0, text: '第一句。', prompt: '',
    imagePath: image, imageAt: null, verticalImagePath: vertical, imageSize: null, error: null,
  }
}

function seriesSegment(key, { vertical = true, chapter = '' } = {}) {
  return {
    id: `seg_${key}`, idx: 0, text: `第 ${key} 段`, imagePrompt: '', chapter,
    imagePath: `images/${key}.png`, imageAt: null, imageLocked: false,
    candidates: [], audioPath: null, audioSecs: 0, lastPrompt: null, imageSize: null, error: null,
    shots: [seriesShot(`${key}_1`, { image: `images/${key}_1.png`, vertical: vertical ? `images/v_${key}_1.png` : null })],
  }
}

// 过审的母版：16:9、12:22、8 章 46 段、4 张分镜里 3 张出了竖版图
const rowMasterDone = storyItem({
  id: 'bk_rd', title: '十一号尸体', topic: '1995 鹤岗「1·28」特大持枪抢劫案',
  storyId: 'st_r1', totalSecs: 742, counts: { segments: 46, voiced: 46, imaged: 46 },
  settings: { width: 1920, height: 1080 },
  outline: { chapters: Array.from({ length: 8 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 90, beats: [] })) },
  segments: [0, 1, 2, 3].map(i => seriesSegment(`d${i}`, { vertical: i < 3, chapter: `第 ${i + 1} 章` })),
})

// 待审的母版：9:16、12:04、10 章 12 段、竖版图全出齐但还没定稿
const rowMasterPending = storyItem({
  id: 'bk_rp', title: '阿里巴巴走到今天', topic: '18 个人、50 万、182 亿罚单',
  storyId: 'st_r2', totalSecs: 724, counts: { segments: 12, voiced: 12, imaged: 12 },
  settings: { width: 1080, height: 1920 }, render: null, stageLabel: '稿子',
  outline: { chapters: Array.from({ length: 10 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 70, beats: [] })) },
  segments: [0, 1, 2].map(i => seriesSegment(`p${i}`, { vertical: true, chapter: `第 ${i + 1} 章` })),
})

const rowXhsA = storyItem({ id: 'bk_rx1', title: '小红书上集', storyId: 'st_r1', variantPlatform: 'xiaohongshu', totalSecs: 60, counts: { segments: 4 } })
const rowXhsB = storyItem({ id: 'bk_rx2', title: '小红书下集', storyId: 'st_r1', variantPlatform: 'xiaohongshu', totalSecs: 60, counts: { segments: 4 } })

const rowStories = [
  {
    id: 'st_r1', groupId: 'gr_1', title: '十一号尸体',
    brief: '烧掉了脸，却漏了那枚文身 —— 从一具认不出身份的尸体讲起。',
    masterId: 'bk_rd', approvedAt: '2026-12-09T10:00:00.000Z',
  },
  {
    id: 'st_r2', groupId: 'gr_1', title: '阿里巴巴走到今天',
    brief: '一次处罚怎么逼出十八个人的十年 —— 哪一步是拐点。',
    masterId: 'bk_rp', approvedAt: '',
  },
]

const rowItems = [rowMasterDone, rowMasterPending, rowXhsA, rowXhsB]

// 服务端算好的中文文案：前端只管显示，不在本地重算判定
const rowStates = {
  st_r1: {
    bilibili: { status: 'published', label: '已发布', count: 1, date: '12-09' },
    youtube: { status: 'idle', label: '未做', count: 0 },
    xiaohongshu: { status: 'ready', label: '2 集', count: 2 },
    x: { status: 'ready', label: '待切片', count: 0 },
  },
  st_r2: {
    bilibili: { status: 'gated', label: '待派生', count: 0 },
    youtube: { status: 'gated', label: '待派生', count: 0 },
    xiaohongshu: { status: 'gated', label: '待派生', count: 0 },
    x: { status: 'gated', label: '待派生', count: 0 },
  },
}

function seriesRowView(extraItems = [], extraStories = []) {
  const { seriesGroupsView } = loadPlugin()
  return seriesGroupsView(
    [group],
    [bili],
    [...episodes, ...rowItems, ...extraItems],
    [...rowStories, ...extraStories],
  )[0]
}

function renderSeriesRow(storyStates = rowStates, extra = {}) {
  const { GroupView } = loadPlugin()
  return GroupView({
    view: extra.view ?? seriesRowView(),
    storyStates,
    onOpen: () => {},
    onPublish: () => {},
    onBack: () => {},
    onAddEpisode: () => {},
    onAddChannel: () => {},
    onEdit: () => {},
    onEditChannel: () => {},
    onAttach: () => {},
    onOpenStory: extra.onOpenStory ?? (() => {}),
    onCreateStory: extra.onCreateStory ?? (() => {}),
  })
}

test('GroupView：故事分区的标题、pill、母版体检行与平台状态', () => {
  const text = textOf(renderSeriesRow())
  // 分区头 + 壳头副标题都报故事数
  assert.match(text, /故事 · 2/)
  assert.match(text, /每个故事先做中文母版/)
  assert.match(text, /· 2 个故事/)
  // 壳头副标题照设计稿：一句话 · 母题 · 故事数
  assert.match(text, /母题：一张桌子、一笔账 · 2 个故事/)
  // 标题 + 母版 topic 副标题 + 过审状态
  assert.match(text, /十一号尸体/)
  assert.match(text, /1995 鹤岗「1·28」特大持枪抢劫案/)
  assert.match(text, /母版已过审/)
  assert.match(text, /阿里巴巴走到今天/)
  assert.match(text, /母版待审/)
  // 母版体检行：画幅 / 时长 / 章段 / 竖版图进度 / 定稿状态（文案照 mockup 两种写法）
  assert.match(text, /中文母版 16:9 · 12:22 · 8 章 46 段/)
  assert.match(text, /竖版图 9:16 已出 3 张/)
  assert.match(text, /12-09 定稿/)
  assert.match(text, /中文母版 9:16 · 12:04 · 10 章 12 段/)
  // 没定稿的按「出到 d / t」说，和 mockup 第二行一个写法
  assert.match(text, /竖版图 9:16 出到 3 \/ 3/)
  assert.match(text, /图已出齐，等定稿/)
  // 平台状态直接用服务端 label
  assert.match(text, /已发布/)
  assert.match(text, /2 集/)
  assert.match(text, /待派生/)
  assert.match(text, /未做/)
})

test('GroupView：storyStates 还没到时右列用 items 兜底估算', () => {
  const tree = renderSeriesRow({})
  const text = textOf(tree)
  // 过审 + 母版有成片 → 待导出；没有 YouTube 变体 → 未做；两个小红书变体都成片 → 2 集
  assert.match(text, /待导出/)
  assert.match(text, /未做/)
  assert.match(text, /2 集/, '兜底也要和服务端一个口径：多集全成片就是「N 集」')
  // 待审故事：母版在、没过审 → 待派生（含没有变体的 YouTube / 小红书，gated 排在空变体之前）
  const cells = findAll(tree, node => node.props?.className === 'sd-st')
  assert.equal(cells.filter(cell => cell.children.includes('待派生')).length, 3,
    '待审故事三行都得是待派生，不能先闪「未做」')
  // 「已发布」要读 publish.json 才算得出来，兜底永远给不出 —— 说明上面几条确实是本地估的
  assert.doesNotMatch(text, /已发布/)
})

test('GroupView：整行可点，点击与 Enter 都把 story.id 交给 onOpenStory', () => {
  const opened = []
  const tree = renderSeriesRow(rowStates, { onOpenStory: id => opened.push(id) })
  const rows = findAll(tree, node => node.props?.className === 'sd-storyrow')
  assert.equal(rows.length, 2, '两个故事应该渲染出两行')
  rows.forEach(row => {
    assert.equal(row.props.role, 'button', '故事行是 div[role=button]')
    row.props.onClick()
  })
  assert.deepEqual(opened, ['st_r1', 'st_r2'], '点击要收到各自的 story.id')
  opened.length = 0
  rows[0].props.onKeyDown({ key: 'Enter', preventDefault() {} })
  assert.deepEqual(opened, ['st_r1'], '键盘 Enter 也能点开')
})

test('GroupView：横屏封面取母版第一张分镜图，竖屏封面取第一张竖版图', () => {
  const { GroupView } = loadPlugin()
  const tree = GroupView({
    view: seriesRowView(),
    storyStates: rowStates,
    onOpen: () => {}, onPublish: () => {}, onBack: () => {},
    onAddEpisode: () => {}, onAddChannel: () => {}, onEdit: () => {},
    onEditChannel: () => {}, onAttach: () => {}, onOpenStory: () => {}, onCreateStory: () => {},
  })
  const rows = findAll(tree, node => node.props?.className === 'sd-storyrow')
  const imgs16 = rows.map(row => findAll(row, node => node.props?.className === 'sd-cover16'))
  const imgs9 = rows.map(row => findAll(row, node => node.props?.className === 'sd-cover9'))
  // 横屏封面走母版 projectThumb 的第一张分镜图
  assert.match(imgs16[0][0].props.src, /\/media\/bk_rd\/images\/d0_1\.png/)
  // 竖屏封面走第一张有 verticalImagePath 的分镜图
  assert.match(imgs9[0][0].props.src, /\/media\/bk_rd\/images\/v_d0_1\.png/)
  // 两个母版都有竖版图，所以两行都是 img；占位分支单独造一个没图的故事验
  assert.ok(imgs16.every(list => list.length === 1 && list[0].type === 'img'))
  assert.ok(imgs9.every(list => list.length === 1 && list[0].type === 'img'))
})

test('GroupView：母版一张竖版图都没有时，sd-cover9 是占位块不是坏图', () => {
  const { seriesGroupsView, GroupView } = loadPlugin()
  const bare = storyItem({
    id: 'bk_rbare', title: '还没出图', topic: '空母版', storyId: 'st_r3',
    segments: [seriesSegment('b0', { vertical: false })], render: null,
  })
  const view = seriesGroupsView([group], [bili], [...episodes, ...rowItems, bare], [
    ...rowStories,
    { id: 'st_r3', groupId: 'gr_1', title: '还没出图', brief: '', masterId: 'bk_rbare', approvedAt: '' },
  ])[0]
  const tree = GroupView({
    view, storyStates: rowStates,
    onOpen: () => {}, onPublish: () => {}, onBack: () => {},
    onAddEpisode: () => {}, onAddChannel: () => {}, onEdit: () => {},
    onEditChannel: () => {}, onAttach: () => {}, onOpenStory: () => {}, onCreateStory: () => {},
  })
  const rows = findAll(tree, node => node.props?.className === 'sd-storyrow')
  const bareRow = rows.find(row => textOf(row).includes('还没出图'))
  assert.ok(bareRow, '没渲染出没出图的故事行')
  const covers9 = findAll(bareRow, node => node.props?.className === 'sd-cover9')
  assert.equal(covers9.length, 1)
  assert.equal(covers9[0].type, 'span', '没竖版图时是灰底占位块')
  assert.match(textOf(bareRow), /竖版图 9:16 出到 0 \/ 1/)
  assert.match(textOf(bareRow), /竖版图还缺 1 张/)
})

test('GroupView：组里没有故事时给空态提示，分区头仍是「故事 · 0」', () => {
  const { seriesGroupsView, GroupView } = loadPlugin()
  const view = seriesGroupsView([group], [bili], episodes, [])[0]
  const tree = GroupView({
    view,
    storyStates: {},
    onOpen: () => {}, onPublish: () => {}, onBack: () => {},
    onAddEpisode: () => {}, onAddChannel: () => {}, onEdit: () => {},
    onEditChannel: () => {}, onAttach: () => {}, onOpenStory: () => {}, onCreateStory: () => {},
  })
  const text = textOf(tree)
  assert.match(text, /故事 · 0/)
  assert.match(text, /这个题还没有故事 —— 右上角「＋ 新建故事」开一支/)
  assert.equal(findAll(tree, node => node.props?.className === 'sd-storyrow').length, 0, '没有故事就不该有故事行')
})

test('GroupView：壳头「＋ 新建故事」是主按钮，点了回调 onCreateStory', () => {
  const created = []
  const tree = renderSeriesRow(rowStates, { onCreateStory: () => created.push('open') })
  const buttons = findAll(tree, node => node.type === 'button')
  const create = buttons.find(node => textOf(node).trim() === '＋ 新建故事')
  assert.ok(create, '壳头没有「＋ 新建故事」按钮')
  assert.equal(create.props['data-kind'], 'primary', '建故事是这一层的主按钮')
  create.props.onClick()
  assert.deepEqual(created, ['open'])
  // 老按钮一个都不能少
  const labels = buttons.map(node => textOf(node).trim())
  assert.ok(labels.includes('系列设置'))
  assert.ok(labels.includes('＋ 加通道'))
  assert.ok(labels.includes('新建分集'))
})

test('StoryDialog：从系列页进来时预选当前系列', () => {
  const { StoryDialog } = loadPlugin()
  const tree = StoryDialog({
    groups: [group, { id: 'gr_2', name: '另一个系列', brief: '', motif: '' }],
    items: [],
    stories: [],
    groupContext: group,
    onSave: () => {},
    onClose: () => {},
  })
  assert.match(textOf(tree), /新建故事/)
  const select = findNode(tree, node => node.props?.id === 'sd-story-group')
  assert.ok(select, '没渲染出所属系列下拉')
  assert.equal(select.props.value, 'gr_1', '预选的是当前系列（groupContext）')
})

test('GroupView：平台状态按 status 着色 —— published / ready 绿、idle 灰、其余琥珀', () => {
  const tree = renderSeriesRow()
  const cells = findAll(tree, node => node.props?.className === 'sd-st')
  assert.equal(cells.length, 6, '两个故事各三行平台状态')
  const byText = label => cells.find(cell => cell.children.includes(label))
  assert.equal(byText('已发布').props['data-tone'], 'ok', 'published 是绿的')
  assert.equal(byText('未做').props['data-tone'], 'idle', '没开工是灰的')
  assert.equal(byText('2 集').props['data-tone'], 'ok', 'ready（已成片的「2 集」）照设计稿是绿的')
  const gated = cells.filter(cell => cell.children.includes('待派生'))
  assert.equal(gated.length, 3, '待审故事三行都是 gated')
  gated.forEach(cell => assert.equal(cell.props['data-tone'], 'wait', 'gated 也是琥珀'))
})
