// 故事页 UI：母版卡 / 平台矩阵 / 审一遍弹窗 / 派生弹窗 / 竖版图按钮。
// 夹具直接照 /story op:'view' 的返回体造（master + platforms 四格 + review），
// StoryPage 是纯组件，喂 props 就能渲染，不用起服务。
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

// ---------------------------------------------------------------------------
// 夹具：一个已过审的故事（母版 + 2 集小红书变体），四格平台状态齐全
// ---------------------------------------------------------------------------

const group = { id: 'gr_1', name: '案发之后', brief: '从一具认不出身份的尸体讲起', motif: '冷蓝雨夜、案卷桌面' }

function storyShot(id, { image = null, vertical = null } = {}) {
  return { id, idx: 0, text: '第一句旁白。', prompt: '', imagePath: image, verticalImagePath: vertical }
}

function storySegment(index, { vertical = true } = {}) {
  return {
    id: `seg_${index}`, idx: index, chapter: `第 ${index + 1} 章`, text: `第 ${index + 1} 段旁白。`,
    imagePrompt: '', imagePath: `images/s${index}.png`, imageAt: 1700000000000,
    verticalImagePath: vertical ? `images/v_s${index}.png` : null,
    shots: [
      storyShot(`sh_${index}_0`, { image: `images/s${index}_0.png`, vertical: vertical ? `images/v_${index}_0.png` : null }),
      storyShot(`sh_${index}_1`, { image: `images/s${index}_1.png`, vertical: vertical ? `images/v_${index}_1.png` : null }),
    ],
  }
}

// 母版：16:9、12:22、8 章 46 段、4 句全出了横竖两套图
const master = {
  id: 'bk_m',
  title: '十一号尸体：鹤岗 1·28 大案如何被一处文身认出',
  topic: '1995 鹤岗「1·28」特大持枪抢劫案',
  settings: { width: 1920, height: 1080 },
  totalSecs: 742,
  counts: { segments: 46, voiced: 46, imaged: 46, shots: 4, imageTotal: 4, imageDone: 4 },
  outline: { chapters: Array.from({ length: 8 }, (_, i) => ({ title: `第 ${i + 1} 章` })) },
  segments: [0, 1].map(i => storySegment(i)),
  render: { path: 'renders/m.mp4', secs: 742 },
  task: null,
  language: 'zh',
  cover: null,
  horizontalCover: 'images/cover16.png',
  verticalCover: 'images/cover9.png',
}

function xhsItem(id, title) {
  return {
    id, title, topic: title,
    settings: { width: 1080, height: 1920 },
    totalSecs: 364,
    counts: { segments: 4, voiced: 4, imaged: 4, shots: 2, imageTotal: 2, imageDone: 2 },
    segments: [storySegment(0)],
    render: { path: `renders/${id}.mp4`, secs: 364 },
    task: null,
    language: 'zh',
    storyId: 'st_1',
    variantPlatform: 'xiaohongshu',
  }
}

const xhsA = xhsItem('bk_x1', '上集')
const xhsB = xhsItem('bk_x2', '下集')

const reviewRows = [
  { id: 'outline', label: '大纲章节齐，且与稿子对得上', ok: true, detail: '8 章' },
  { id: 'images', label: '横版图与竖版图都出齐', ok: true, detail: '4 张横版 + 4 张竖版' },
  { id: 'anchors', label: '人物锚点已定稿', ok: true, detail: '3 / 3 已定稿' },
  { id: 'script', label: '稿子体检没有 error', ok: true, detail: '没有错误' },
]

const bilibiliCopy = '鹤岗 1·28 大案：烧掉了脸，却漏了那枚文身。｜知识·人文历史'

const platforms = {
  bilibili: {
    id: 'bilibili', status: 'published', label: '已发布', count: 1, date: '12-09',
    copy: bilibiliCopy, mode: '母版直出',
    specs: [{ width: 1920, height: 1080, language: 'zh' }],
    episodes: [{
      id: 'bk_m', title: master.title, episodeNo: null, language: 'zh', secs: 742,
      hasRender: true, stage: 'rendered',
    }],
  },
  youtube: {
    id: 'youtube', status: 'idle', label: '未做', count: 0,
    copy: '', mode: '英文派生', specs: [], episodes: [],
  },
  xiaohongshu: {
    id: 'xiaohongshu', status: 'ready', label: '2 集', count: 2,
    copy: '烧掉了脸，为什么漏了左臂文身。', mode: '竖版 · 切断',
    specs: [
      { width: 1080, height: 1920, language: 'zh' },
      { width: 1080, height: 1920, language: 'zh' },
    ],
    episodes: [
      { id: 'bk_x1', title: '上集', episodeNo: 1, language: 'zh', secs: 364, hasRender: true, stage: 'rendered' },
      { id: 'bk_x2', title: '下集', episodeNo: 2, language: 'zh', secs: 358, hasRender: true, stage: 'rendered' },
    ],
  },
  x: {
    id: 'x', status: 'ready', label: '待切片', count: 2,
    copy: '', mode: '60 秒切片',
    specs: [{ width: 1080, height: 1920, language: 'zh' }],
    episodes: [
      { id: 'bk_x1', title: '上集', episodeNo: 1, language: 'zh', secs: 364, hasRender: true, stage: 'rendered' },
      { id: 'bk_x2', title: '下集', episodeNo: 2, language: 'zh', secs: 358, hasRender: true, stage: 'rendered' },
    ],
  },
}

const storyView = {
  id: 'st_1',
  groupId: 'gr_1',
  title: '十一号尸体',
  brief: '烧掉了脸，却漏了那枚文身 —— 从一具认不出身份的尸体讲起。',
  motif: '冷蓝雨夜、案卷桌面、红色线索笔',
  approvedAt: '2026-12-09T10:00:00.000Z',
  review: { ok: true, rows: reviewRows },
  master,
  platforms,
}

const storyData = { items: [master, xhsA, xhsB], groups: [group] }

/** 未过审版本：四格状态全 gated，只有 B站那格因为母版在而有 episode。 */
function pendingStory() {
  const gated = { status: 'gated', label: '待派生', count: 0 }
  return {
    ...storyView,
    approvedAt: '',
    review: {
      ok: false,
      rows: reviewRows.map((row, index) => (index === 1
        ? { ...row, ok: false, detail: '横版图还缺 1 张' }
        : row)),
    },
    platforms: {
      bilibili: { ...platforms.bilibili, status: gated.status, label: gated.label, date: undefined },
      youtube: { ...platforms.youtube, ...gated },
      xiaohongshu: { ...platforms.xiaohongshu, ...gated, episodes: [], specs: [] },
      x: { ...platforms.x, ...gated, episodes: [], specs: [] },
    },
  }
}

function renderPage(story = storyView, extra = {}) {
  const { StoryPage } = loadPlugin()
  return StoryPage({
    story,
    data: extra.data ?? storyData,
    onBack: extra.onBack ?? (() => {}),
    onOpenItem: extra.onOpenItem ?? (() => {}),
    onOpenPublish: extra.onOpenPublish ?? (() => {}),
    onReload: extra.onReload ?? (() => {}),
    onApprove: extra.onApprove ?? (() => {}),
    onUnapprove: extra.onUnapprove ?? (() => {}),
    onDerive: extra.onDerive ?? (() => true),
  })
}

const buttonsOf = (tree, label) => findAll(tree, node => node.type === 'button' && textOf(node).trim() === label)
const cardsOf = tree => findAll(tree, node => node.props?.className === 'sd-pcard')
/** 平台格按 phead 里那个 <b> 的平台名认，别用整卡文本 includes 去猜。 */
const cardOf = (tree, name) => cardsOf(tree).find(card => findAll(card, node => node.type === 'b')
  .some(node => textOf(node).trim() === name))

// ---------------------------------------------------------------------------

test('StoryPage：母版卡的过审 pill、体检条四行与母版说明', () => {
  const tree = renderPage()
  const text = textOf(tree)
  // 头部：面包屑带系列名、副标题带 topic 和母题
  assert.match(text, /‹ 案发之后 › 故事/)
  assert.match(text, /1995 鹤岗「1·28」特大持枪抢劫案 · 母题：冷蓝雨夜/)
  // 过审 pill 带定稿日期
  assert.match(text, /已过审 · 12-09 定稿/)
  // 母版说明：画幅 · 时长 · 章段镜 · 出图方式，再补一句竖版同批出图的交代
  assert.match(text, /横屏 1920×1080 · 12:22 · 8 章 46 段 4 镜 · 一句一镜/)
  assert.match(text, /竖版同批出图 4 张，构图规则按竖屏重写，人物锚点一致/)
  // 体检条四条短句：稿子体检 / 分镜图 / 竖版图 / 人物锚点（不把 label+detail 整句拼上来）
  assert.match(text, /稿子体检无错/)
  assert.match(text, /分镜图 4 \/ 4/)
  assert.match(text, /竖版图 4 \/ 4/)
  assert.match(text, /人物锚点 3 \/ 3 已定稿/)
  assert.doesNotMatch(text, /稿子体检没有 error 没有错误/, '不再出现 label+detail 的车轱辘话')
  // 竖版图有图就出 img，不给裂图占位
  const vertical = findAll(tree, node => node.props?.className === 'sd-m9')
  assert.equal(vertical.length, 1)
  assert.equal(vertical[0].type, 'img')
  assert.match(vertical[0].props.src, /\/media\/bk_m\/images\/cover9\.png/)
})

test('StoryPage：四格平台矩阵的 mode 徽章、规格、文案摘录与状态', () => {
  const tree = renderPage()
  assert.equal(cardsOf(tree).length, 4, 'B站 / YouTube / 小红书 / X 四格')
  const bili = cardOf(tree, 'B站')
  const yt = cardOf(tree, 'YouTube')
  const xhs = cardOf(tree, '小红书')
  const x = cardOf(tree, 'X')
  assert.ok(bili && yt && xhs && x, '四格都渲染出来了')

  // 每格右上角的派生方式徽章
  assert.match(textOf(bili), /母版直出/)
  assert.match(textOf(yt), /英文派生/)
  assert.match(textOf(xhs), /竖版 · 切断/)
  assert.match(textOf(x), /60 秒切片/)

  // B站那格就是母版：标题、规格、文案摘录、已发布状态都在
  assert.match(textOf(bili), new RegExp(master.title))
  assert.match(textOf(bili), /1920×1080/)
  assert.match(textOf(bili), /12:22/)
  assert.match(textOf(bili), /4:3 封面/)
  assert.ok(textOf(bili).includes(bilibiliCopy), '文案摘录出现在 B站格里')
  assert.match(textOf(bili), /已发布 12-09/)

  // 小红书两集：标题用 · 连，时长两段都在
  assert.match(textOf(xhs), /上集 · 下集/)
  assert.match(textOf(xhs), /364|6:04/)
  assert.match(textOf(xhs), /2 集/)
  assert.match(textOf(xhs), /烧掉了脸，为什么漏了左臂文身。/)

  // statusline：3 条成片（母版 + 2 集竖版，X 复用不重复数）、1 条待派生（YouTube）
  assert.match(textOf(tree), /母版已过审/)
  assert.match(textOf(tree), /3 条成片/)
  assert.match(textOf(tree), /1 条待派生/)
  // 派生关系说明照 mockup
  // textOf 用空格拼 children，所以「英文版」和后文之间会多一个空格
  assert.match(textOf(tree), /英文版\s+复制母版分镜图并本地化重写旁白/)
  assert.match(textOf(tree), /X\s+从任一竖版成片切片/)
})

test('StoryPage：B站格有母版就只有「打开 / 导出发布包」，不出派生按钮', () => {
  const tree = renderPage()
  const bili = cardOf(tree, 'B站')
  const labels = findAll(bili, node => node.type === 'button').map(node => textOf(node).trim())
  assert.deepEqual(labels, ['打开', '导出发布包'], 'B站格只有这两个按钮')
  assert.ok(!labels.includes('派生'), '母版直出的格子不该有派生按钮')

  // 点击把第一个 episode 的 id 交出去
  const opened = []
  const published = []
  const again = renderPage(storyView, {
    onOpenItem: id => opened.push(id),
    onOpenPublish: id => published.push(id),
  })
  const bili2 = cardOf(again, 'B站')
  const btns = findAll(bili2, node => node.type === 'button')
  btns.find(node => textOf(node).trim() === '打开').props.onClick()
  btns.find(node => textOf(node).trim() === '导出发布包').props.onClick()
  assert.deepEqual(opened, ['bk_m'])
  assert.deepEqual(published, ['bk_m'])
})

test('StoryPage：YouTube 空格子给人话，母版过审后派生按钮可点', () => {
  const tree = renderPage()
  const yt = cardOf(tree, 'YouTube')
  assert.match(textOf(yt), /还没做。母版过审后可直接派生。/)
  const derive = buttonsOf(yt, '派生')
  assert.equal(derive.length, 1)
  assert.equal(derive[0].props.disabled, false, '已过审 → 派生按钮是可点的')

  const derived = []
  const again = renderPage(storyView, { onDerive: platform => derived.push(platform) })
  const yt2 = cardOf(again, 'YouTube')
  buttonsOf(yt2, '派生')[0].props.onClick()
  assert.deepEqual(derived, ['youtube'])
})

test('StoryPage：未过审时派生按钮全灰、lockmsg 到位、pill 是「母版待审」', () => {
  const tree = renderPage(pendingStory())
  const text = textOf(tree)
  assert.match(text, /母版待审/)
  assert.doesNotMatch(text, /已过审/)
  // 三张没有成片的格子都给了人话
  assert.match(text, /还没做。母版过审后可直接派生。/)
  assert.match(text, /先派生小红书竖版，再从成片切 60 秒/)
  // 所有「派生」按钮（三格 + 头部弹窗入口除外）都是灰的
  const derives = findAll(tree, node => node.type === 'button' && textOf(node).trim() === '派生')
  assert.equal(derives.length, 3, 'YouTube / 小红书 / X 三格各一个派生按钮')
  derives.forEach(button => assert.equal(button.props.disabled, true, '没过审不能派生'))
  // 头部「＋ 派生版本」还是能点的（点了进弹窗，弹窗里才整组置灰）
  const entry = buttonsOf(tree, '＋ 派生版本')
  assert.equal(entry.length, 1)
  assert.ok(!entry[0].props.disabled, '「＋ 派生版本」始终可点（弹窗里才整组置灰）')
  // 状态条跟着变
  assert.match(text, /母版待审/)
})

test('StoryPage：X 格两态 —— 没有竖版成片锁住，有成片就变「去切片」', () => {
  // 态一：小红书成片一张都没出（把 hasRender 全关掉）
  const noRender = {
    ...storyView,
    platforms: {
      ...platforms,
      x: { ...platforms.x, episodes: platforms.x.episodes.map(row => ({ ...row, hasRender: false })) },
      xiaohongshu: {
        ...platforms.xiaohongshu,
        episodes: platforms.xiaohongshu.episodes.map(row => ({ ...row, hasRender: false })),
      },
    },
  }
  const locked = renderPage(noRender)
  const lockedX = cardOf(locked, 'X')
  assert.ok(lockedX, '没渲染出 X 格')
  assert.match(textOf(lockedX), /先派生小红书竖版，再从成片切 60 秒/)
  const lockedBtn = buttonsOf(lockedX, '派生')
  assert.equal(lockedBtn.length, 1)
  assert.equal(lockedBtn[0].props.disabled, true, '没有可切的竖版成片，派生按钮永远灰')
  // 这种状态下不能出现「去切片」
  assert.equal(buttonsOf(lockedX, '去切片').length, 0)

  // 态二：小红书成片出齐 → X 格变「去切片」，点了直通那集的发布页
  const published = []
  const ready = renderPage(storyView, { onOpenPublish: id => published.push(id) })
  const readyX = cardOf(ready, 'X')
  assert.ok(readyX, '没渲染出 X 格')
  const slice = buttonsOf(readyX, '去切片')
  assert.equal(slice.length, 1)
  slice[0].props.onClick()
  assert.deepEqual(published, ['bk_x1'], '切片去第一张有成片的竖版')
  assert.equal(buttonsOf(readyX, '派生').length, 0, '有成片时不再给派生按钮')
})

test('StoryPage：面包屑带系列名时 onBack 收到那个系列，找不到系列就回主页', () => {
  const backed = []
  const crumbOf = tree => findAll(tree, node => node.props?.className === 'sd-crumb')[0]
  crumbOf(renderPage(storyView, { onBack: group => backed.push(group) })).props.onClick()
  assert.equal(backed[0]?.id, 'gr_1', '有系列就带着 group 回系列页')

  const orphan = renderPage({ ...storyView, groupId: 'gr_missing' }, { onBack: group => backed.push(group) })
  crumbOf(orphan).props.onClick()
  assert.equal(backed[1], null, '找不到系列就回主页（group 为 null）')
})

test('StoryPage：头部按钮打开看母版与派生弹窗', () => {
  const opened = []
  const tree = renderPage(storyView, { onOpenItem: id => opened.push(id) })
  buttonsOf(tree, '看母版')[0].props.onClick()
  assert.deepEqual(opened, ['bk_m'])
  // 派生弹窗默认关着；渲染出来后三行各带状态
  const { DeriveDialog } = loadPlugin()
  const dialog = DeriveDialog({ story: storyView, onDerive: () => {}, onOpenPublish: () => {}, onClose: () => {} })
  const text = textOf(dialog)
  assert.match(text, /母版已过审，选一个平台开始派生/)
  assert.match(text, /YouTube/)
  assert.match(text, /小红书/)
  assert.match(text, /未做/)
  assert.match(text, /2 集/)
  const rows = findAll(dialog, node => node.props?.className === 'sd-derow')
  assert.equal(rows.length, 3, '只派生 YouTube / 小红书 / X，B站是母版直出')
})

test('DeriveDialog：母版没过审时三行按钮整组置灰并说明原因', () => {
  const { DeriveDialog } = loadPlugin()
  const dialog = DeriveDialog({
    story: pendingStory(), onDerive: () => {}, onOpenPublish: () => {}, onClose: () => {},
  })
  const text = textOf(dialog)
  assert.match(text, /母版还没过审/)
  const buttons = findAll(dialog, node => node.type === 'button' && textOf(node).trim() === '派生')
  assert.equal(buttons.length, 3)
  buttons.forEach(button => assert.equal(button.props.disabled, true))
})

test('ReviewDialog：没全绿时过审按钮灰着并写清还差哪条，全绿才可点', () => {
  const { ReviewDialog } = loadPlugin()
  const bad = {
    ok: false,
    rows: reviewRows.map((row, index) => (index === 1 ? { ...row, ok: false, detail: '横版图还缺 1 张' } : row)),
  }
  const notYet = ReviewDialog({ review: bad, onApprove: () => {}, onUnapprove: () => {}, onClose: () => {} })
  const approveBtn = findAll(notYet, node => node.type === 'button' && textOf(node).trim() === '过审并放行派生')[0]
  assert.ok(approveBtn, '没渲染出过审按钮')
  assert.equal(approveBtn.props.disabled, true)
  assert.match(approveBtn.props.title, /横版图与竖版图都出齐/, '置灰时要说清楚缺哪一条')
  // 列表里 ✓ / ✗ 和 detail 都在
  assert.match(textOf(notYet), /✗ 横版图与竖版图都出齐/)
  assert.match(textOf(notYet), /✓ 大纲章节齐/)

  const good = ReviewDialog({ review: { ok: true, rows: reviewRows }, onApprove: () => {}, onClose: () => {} })
  const readyBtn = findAll(good, node => node.type === 'button' && textOf(node).trim() === '过审并放行派生')[0]
  assert.equal(readyBtn.props.disabled, false, '四条全绿就能过审')
  // 已过审时按钮换成「取消过审」
  const approved = ReviewDialog({ review: { ok: true, rows: reviewRows }, approved: true, onUnapprove: () => {}, onClose: () => {} })
  assert.equal(findAll(approved, node => node.type === 'button' && textOf(node).trim() === '取消过审').length, 1)
  assert.equal(findAll(approved, node => node.type === 'button' && textOf(node).trim() === '过审并放行派生').length, 0)
  // 服务端 409 带回来的中文错误显示在弹窗里
  const errored = ReviewDialog({ review: bad, error: '母版还没到能派生的状态', onClose: () => {} })
  assert.match(textOf(errored), /母版还没到能派生的状态/)
})

test('verticalMissingCount：逐句算缺图，没切句的段按段级算', () => {
  const { verticalMissingCount, verticalButtonLabelOf } = loadPlugin()
  // 两段各两句，其中一段的第二句没出竖版图 → 缺 1
  assert.equal(verticalMissingCount({
    segments: [
      { shots: [storyShot('a', { vertical: 'images/v_a.png' }), storyShot('b', { vertical: 'images/v_b.png' })] },
      { shots: [storyShot('c', { vertical: 'images/v_c.png' }), storyShot('d', { vertical: null })] },
    ],
  }), 1)
  // 没切句的段：有横版图但没竖版图算 1 张，出齐了算 0
  assert.equal(verticalMissingCount({ segments: [{ imagePath: 'images/s.png' }] }), 1)
  assert.equal(verticalMissingCount({ segments: [{ imagePath: 'images/s.png', verticalImagePath: 'images/v.png' }] }), 0)
  // 出齐了 → 文案不是「出竖版图 0 张」
  assert.equal(verticalButtonLabelOf(0), '竖版图已出齐')
  assert.equal(verticalButtonLabelOf(3), '出竖版图 3 张')
})

test('ImagePage：出竖版图按钮带张数，出齐后置灰显示「竖版图已出齐」', () => {
  const { ImagePage } = loadPlugin()
  const base = {
    id: 'bk_v', title: '竖版测试', topic: '竖版测试',
    settings: { width: 1920, height: 1080, visualStyle: 'flatExplain', shotMode: 'segment' },
    counts: { segments: 2, voiced: 2, imaged: 2, shots: 3, imageTotal: 3, imageDone: 3 },
    totalSecs: 60, samples: {}, anchors: [], task: null, render: null,
    segments: [
      { id: 's0', idx: 0, text: '第 1 段', imagePath: 'images/s0.png', shots: [storyShot('a', { vertical: 'images/v_a.png' }), storyShot('b', { vertical: 'images/v_b.png' })] },
      { id: 's1', idx: 1, text: '第 2 段', imagePath: 'images/s1.png', shots: [storyShot('c', { vertical: null })] },
    ],
  }
  const data = {
    settings: base.settings,
    styles: [{ id: 'flatExplain', label: '扁平解说' }],
  }
  const props = { data, busy: false, onAction() {}, onReload() {}, onSettings() {} }

  const missing = ImagePage({ ...props, item: base })
  const btn = buttonsOf(missing, '出竖版图 1 张')[0]
  assert.ok(btn, '缺 1 张时按钮文案要带张数')
  assert.equal(btn.props.disabled, false)
  assert.equal(btn.props.title, '9:16 按竖屏构图重出、不裁横版；母版过审前要出齐')

  const done = ImagePage({
    ...props,
    item: {
      ...base,
      segments: base.segments.map(seg => ({
        ...seg,
        shots: seg.shots.map(shot => ({ ...shot, verticalImagePath: shot.verticalImagePath ?? `images/v_${shot.id}.png` })),
      })),
    },
  })
  const doneBtn = buttonsOf(done, '竖版图已出齐')[0]
  assert.ok(doneBtn, '出齐了要说「已出齐」')
  assert.equal(doneBtn.props.disabled, true, '出齐了就不该还能点')
})

test('StoryView：先渲染加载态，view 回来后交给 StoryPage', () => {
  const { StoryView } = loadPlugin()
  const loading = StoryView({
    storyId: 'st_1', data: storyData,
    onBack: () => {}, onOpenItem: () => {}, onOpenPublish: () => {}, onReload: () => {}, setNotice: () => {},
  })
  // 测试替身里 useEffect 不跑，所以停在加载态 —— 正好验证它不会先崩
  assert.match(textOf(loading), /正在读故事/)
  assert.match(textOf(loading), /‹ 返回/)
})
