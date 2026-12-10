// 故事层：一个题（系列）下面的一支片。
//
// 分层：系列 group（题） → 故事 story（一支片） → 母版 master + 各平台版本 variant。
// 母版是中文 16:9 的原片；各平台版本都从母版派生，事实、人物、意象只有一份。
//
// 这一层解决两个老问题：
// 1. 同一个题在不同平台各建一条系列，母题和人物锁要在三处各写一遍；
// 2. 发布页靠标题字符串猜「同一个题」（topicKey），中英文题面会被拆成两个题。
import { createHash, randomUUID } from 'node:crypto'

/** 平台归属：变体记在哪个平台；'other' 兜底按画幅和语言猜。 */
export const STORY_PLATFORMS = ['bilibili', 'youtube', 'xiaohongshu', 'x', 'other']

export function normalizePlatform(value) {
  const id = String(value ?? '').trim()
  return STORY_PLATFORMS.includes(id) ? id : 'other'
}

/**
 * 一个题目的分组键：去掉「（上）/（下）」和副标题，让上/下集与长版落到同一页。
 * 派生项目继承源项目的题面键，不然英文版会自己裂成一个题。
 */
export function topicKeyOf(item = {}) {
  const raw = String(item.topic || item.title || '').replace(/\s+/g, ' ').trim()
  if (!raw) return ''
  const stripped = raw
    .replace(/[（(]\s*(?:上|下|中|上集|下集|上篇|下篇|前篇|后篇|part\s*\d+|[ivx]+)\s*[)）]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  const head = stripped.split(/[：:｜|]/)[0].trim() || stripped
  return head.replace(/[\s·,，。.!！?？"'“”‘’]/g, '').toLocaleLowerCase()
}

/** 题面键的展示形态：去掉括号后缀和副标题，只留题。 */
export function topicDisplayTitle(item = {}) {
  const raw = String(item.topic || item.title || '').replace(/\s+/g, ' ').trim()
  const stripped = raw
    .replace(/[（(]\s*(?:上|下|中|上集|下集|上篇|下篇|前篇|后篇|part\s*\d+|[ivx]+)\s*[)）]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  return stripped.split(/[：:｜|]/)[0].trim() || stripped || raw
}

/** 沿派生链找到根项目（自己或祖先），带环保护。 */
export function rootItemOf(item = {}, byId = new Map()) {
  const seen = new Set([item.id])
  let current = item
  while (current?.derivedFrom && byId.has(current.derivedFrom)) {
    const next = byId.get(current.derivedFrom)
    if (!next || seen.has(next.id)) break
    seen.add(next.id)
    current = next
  }
  return current
}

/**
 * 故事键：题面键 + 派生根的题面键取其一。
 * 派生链上的人（如英文版）跟着源项目的题走，中英文题面不同也不会裂成两个故事。
 */
export function storyKeyOf(item = {}, byId = new Map()) {
  const root = rootItemOf(item, byId)
  const own = topicKeyOf(item)
  const fromRoot = root && root !== item ? topicKeyOf(root) : ''
  return fromRoot || own
}

/** 故事记录本身只放跨平台共享的东西：题、简介、母题、母版、过审时间。 */
/** 故事 id 前缀，和 store.newId 同规则；这里不引 store，避免两边互相 import 成环。 */
export function newStoryId() {
  return `st_${randomUUID().replace(/-/g, '').slice(0, 12)}`
}

/**
 * 故事 id 由母版 id 决定，而不是每次读 state 都随机发一个。
 *
 * 迁移是纯函数、每次读都跑一遍；用随机 id 会让「上一次读到的故事 id」
 * 在下一次 mutate（会强制重读磁盘）时失效，过审和派生全都找不到故事。
 */
export function storyIdFor(masterId) {
  const digest = createHash('sha256').update(String(masterId)).digest('hex')
  return `st_${digest.slice(0, 12)}`
}

export function normalizeStoryRow(row = {}) {
  const title = String(row.title ?? '').trim().slice(0, 80)
  if (!title) return null
  const raw = String(row.id ?? '').trim()
  const id = /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : newStoryId()
  return {
    id,
    groupId: /^[A-Za-z0-9_-]{1,64}$/.test(String(row.groupId ?? '').trim())
      ? String(row.groupId).trim() : '',
    title,
    brief: String(row.brief ?? '').trim().slice(0, 300),
    motif: String(row.motif ?? '').trim().slice(0, 80),
    masterId: /^[A-Za-z0-9_-]{1,64}$/.test(String(row.masterId ?? '').trim())
      ? String(row.masterId).trim() : '',
    // 过审时间戳：非空才算放行派生；母版改稿后要清掉
    approvedAt: typeof row.approvedAt === 'string' ? row.approvedAt : '',
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
    updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : '',
  }
}


/**
 * 母版过审判据：内容过了、图片过了，才放行派生。
 *
 * 四条都必须是「可核对的事实」，不能靠人凭感觉点通过：
 * 1. 大纲章节齐，且章节名和稿子对得上（否则派生时大纲与稿子会错位）；
 * 2. 每个镜头都有图，且竖版图同批出齐（9:16 的图要按竖屏构图重出，不是裁切）；
 * 3. 人物锚点全部定稿（版本要沿用同一张脸）；
 * 4. 稿子体检没有 error（错字类问题在成片后才看见，返工 = 重配音 + 重出图 + 重渲染）。
 */
export function masterReviewState(item = {}, { checks = null } = {}) {
  const rows = []
  const segments = Array.isArray(item.segments) ? item.segments : []

  const chapters = Array.isArray(item.outline?.chapters) ? item.outline.chapters : []
  const coldTitle = String(item.outline?.coldOpen?.title ?? '').trim()
  const titles = new Set(chapters.map(row => String(row.title ?? '').trim()).filter(Boolean))
  const unmatched = segments.filter(seg => {
    const title = String(seg.chapter ?? '').trim()
    return title && title !== coldTitle && !titles.has(title)
  })
  const outlineOk = chapters.length > 0 && unmatched.length === 0
  rows.push({
    id: 'outline',
    label: '大纲章节齐，且与稿子对得上',
    ok: outlineOk,
    detail: outlineOk
      ? `${chapters.length} 章`
      : chapters.length === 0
        ? '还没有大纲'
        : `有 ${unmatched.length} 段的章节名对不上大纲`,
  })

  const shots = segments.flatMap(seg => (Array.isArray(seg.shots) && seg.shots.length ? seg.shots : [seg]))
  const missingImage = shots.filter(shot => !shot.imagePath).length
  const missingVertical = shots.filter(shot => !shot.verticalImagePath).length
  rows.push({
    id: 'images',
    label: '横版图与竖版图都出齐',
    ok: shots.length > 0 && missingImage === 0 && missingVertical === 0,
    detail: shots.length === 0
      ? '还没有分镜'
      : missingImage > 0
        ? `横版图还缺 ${missingImage} 张`
        : missingVertical > 0
          ? `竖版图还缺 ${missingVertical} 张`
          : `${shots.length} 张横版 + ${shots.length} 张竖版`,
  })

  const anchors = Array.isArray(item.anchors) ? item.anchors : []
  const unapproved = anchors.filter(row => !row.approved)
  rows.push({
    id: 'anchors',
    label: '人物锚点已定稿',
    ok: unapproved.length === 0,
    detail: anchors.length === 0 ? '没有锚点' : `${anchors.length - unapproved.length} / ${anchors.length} 已定稿`,
  })

  const errorCount = Number(checks?.counts?.error ?? 0)
  rows.push({
    id: 'script',
    label: '稿子体检没有 error',
    ok: checks ? errorCount === 0 : true,
    detail: checks
      ? (errorCount === 0 ? '没有错误' : `${errorCount} 处错误`)
      : '还没体检',
  })

  return {
    ok: rows.every(row => row.ok),
    rows,
  }
}

/** 项目在某平台上的产出物：有成片才算已就绪。 */
export function variantStateOf(item = {}) {
  if (item.render?.path) return 'done'
  if (item.task?.running) return 'running'
  if (item.stage === 'imaged' || item.stage === 'voiced') return 'working'
  return 'idle'
}
