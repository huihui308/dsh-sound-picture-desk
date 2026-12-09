// 发布规则：小红书 / X / YouTube / B站。
// 数值是 2026-11-23 的口径，平台会变；集中放这里，改规则不用翻业务代码。
// 加权长度按 X 官方口径：CJK 2、URL 23、其余 1。
export const RULE_VERSION = '2026-12-08'

export const PLATFORM_ORDER = ['xiaohongshu', 'x', 'youtube', 'bilibili']
export const DEFAULT_TARGETS = ['xiaohongshu', 'x']

/** 发布平台按体裁分流：短视频仍出小红书/X，中文长解说三平台一起发。 */
export function platformsForFormat(format) {
  return format === 'long' ? ['xiaohongshu', 'youtube', 'bilibili'] : [...DEFAULT_TARGETS]
}

/**
 * 平台按画幅优先：中文长视频出小红书 + YouTube + B站；
 * 英文长视频只走 YouTube；竖屏短视频回到体裁分流。
 * 横屏长片发小红书时，发布包会用 1080×1920 竖版成片（见 publish.vertical）。
 */
export function platformsForItem(item = {}) {
  const settings = item.settings ?? {}
  const isLandscape = Number(settings.width) > Number(settings.height)
  const isLong = isLandscape || item.format === 'long' || settings.format === 'long'
  if (!isLong) return platformsForFormat('short')
  if (item.language === 'en') return ['youtube']
  return platformsForFormat('long')
}

export const PLATFORMS = {
  xiaohongshu: {
    id: 'xiaohongshu',
    label: '小红书',
    composeUrl: 'https://creator.xiaohongshu.com/publish/publish',
    summary: '视频 9:16 · 封面 3:4 · 标题 ≤20 字 · 正文 ≤1000 字 · 置顶评论 ≤1000 字',
    video: { width: 1080, height: 1920, ratio: '9:16', maxSecs: 15 * 60, maxBytes: 2 * 1024 ** 3 },
    cover: { width: 1080, height: 1440, ratio: '3:4' },
    title: { max: 20 },
    body: { max: 1000 },
    tags: { max: 10, recommended: '建议 3–5 个' },
    comment: { max: 1000 },
  },
  x: {
    id: 'x',
    label: 'X（Twitter）',
    composeUrl: 'https://x.com/compose/post',
    summary: '2–4 条 thread · 每条 ≤280 加权字符 · 视频 ≤2:20 · 取首帧',
    video: { width: 1080, height: 1920, ratio: '9:16', maxSecs: 140, maxBytes: 512 * 1024 * 1024 },
    text: { maxWeighted: 280 },
    thread: { maxPosts: 5 },
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    composeUrl: 'https://studio.youtube.com/',
    summary: '16:9 长解说 · 标题 ≤100 字符 · 描述 ≤5000 字符 · 缩略图 1280×720 · 章节 ≥3 条',
    video: { width: 1920, height: 1080, ratio: '16:9', maxSecs: 12 * 3600, maxBytes: 256 * 1024 ** 3 },
    cover: { width: 1280, height: 720, ratio: '16:9' },
    title: { max: 100 },
    description: { max: 5000 },
    tags: { max: 15, maxChars: 500, recommended: '建议 3–15 个' },
    chapters: { min: 3, minSeconds: 10 },
  },
  bilibili: {
    id: 'bilibili',
    label: 'B站',
    composeUrl: 'https://member.bilibili.com/platform/upload/video/frame',
    summary: '16:9 长视频 · 封面 4:3 1200×900 · 标题 ≤80 字 · 简介 ≤2000 字 · 标签 ≤10 个',
    video: { width: 1920, height: 1080, ratio: '16:9', maxSecs: 10 * 3600, maxBytes: 8 * 1024 ** 3 },
    cover: { width: 1200, height: 900, ratio: '4:3' },
    title: { max: 80 },
    description: { max: 2000 },
    tags: { max: 10, recommended: '建议 3–10 个' },
  },
}

// URL 字符类要排除空白、CJK 与全角标点：否则「看这里https://example.com/abc很好」
// 会把「很好」一起吞进 URL 按 23 计，而它们实际按 2/字计。
const URL_RE = /https?:\/\/[^\s\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]+/g
// 紧挨 URL 的英文标点不属于 URL，留在原文里按普通字符计重
const URL_TAIL_RE = /[.,;:!?'")\]]+$/
// 中日韩文字与全角标点：X 按 2 计重
const CJK_RE = /[\u1100-\u11FF\u2E80-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/

function plainWeight(text) {
  let total = 0
  for (const ch of String(text)) {
    total += ch.codePointAt(0) > 0xffff ? 2 : CJK_RE.test(ch) ? 2 : 1
  }
  return total
}

/** X 的加权长度：URL 固定 23，中日韩与 emoji 按 2，其余按 1。 */
export function weightedLength(value) {
  const text = String(value ?? '')
  let total = 0
  let last = 0
  for (const match of text.matchAll(URL_RE)) {
    const url = match[0].replace(URL_TAIL_RE, '')
    total += plainWeight(text.slice(last, match.index))
    total += 23
    last = match.index + url.length
  }
  total += plainWeight(text.slice(last))
  return total
}

/** X 的帖子序列：新数据用 posts；老数据只有 text，读的时候当成一条。 */
export function xPosts(variant = {}) {
  const list = Array.isArray(variant.posts) ? variant.posts.map(text => String(text ?? '')) : []
  if (list.length) return list
  const text = String(variant.text ?? '')
  return text.trim() ? [text] : []
}

/** 秒 → YouTube 章节时间戳：0:00 / 1:05 / 1:01:01。 */
export function formatTimestamp(value) {
  const total = Math.max(0, Math.round(Number(value) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

/**
 * YouTube 最终描述：模型只写正文，章节与 AI 披露由工作台拼上去，避免模型编时间戳。
 */
export function youtubeDescription(variant = {}, { chapters = [], language = 'zh' } = {}) {
  const body = String(variant.description ?? '').trim()
  const chapterText = chapters.length
    ? chapters.map(row => `${formatTimestamp(row.start)} ${row.title}`).join('\n')
    : ''
  const disclosure = variant.alteredContent
    ? (language === 'en'
      ? 'This video was made with AI-generated visuals and narration.'
      : '本视频的画面与旁白由 AI 生成。')
    : ''
  return [
    body,
    chapterText ? (language === 'en' ? 'Chapters' : '章节目录') + '\n' + chapterText : '',
    disclosure,
  ].filter(Boolean).join('\n\n')
}

export function countVariant(platformId, variant = {}, options = {}) {
  if (platformId === 'youtube') {
    const chapters = options.chapters ?? []
    return {
      title: [...String(variant.title ?? '')].length,
      description: [...youtubeDescription(variant, options)].length,
      tags: Array.isArray(variant.tags) ? variant.tags.filter(tag => String(tag).trim()).length : 0,
      tagChars: (Array.isArray(variant.tags) ? variant.tags : []).join(',').length,
      chapters: chapters.length,
    }
  }
  if (platformId === 'bilibili') {
    return {
      title: [...String(variant.title ?? '')].length,
      description: [...String(variant.description ?? '')].length,
      tags: Array.isArray(variant.tags) ? variant.tags.filter(tag => String(tag).trim()).length : 0,
      tagChars: (Array.isArray(variant.tags) ? variant.tags : []).join(',').length,
    }
  }
  if (platformId === 'xiaohongshu') {
    return {
      title: [...String(variant.title ?? '')].length,
      body: [...String(variant.body ?? '')].length,
      tags: Array.isArray(variant.tags) ? variant.tags.length : 0,
      comment: [...String(variant.comment ?? '')].length,
    }
  }
  const weights = xPosts(variant).map(part => weightedLength(part))
  return {
    weighted: weights.length ? Math.max(...weights) : 0,
    total: weights.reduce((sum, value) => sum + value, 0),
    posts: weights,
    count: weights.length,
  }
}

export function formatDuration(value) {
  const total = Math.max(0, Math.round(Number(value) || 0))
  const minutes = Math.floor(total / 60)
  const secs = total % 60
  return minutes + ':' + String(secs).padStart(2, '0')
}

/** X 主帖切片窗口：从 start 开始最多 maxSecs 秒；越界夹到片长内。 */
export function clipWindow(totalSecs, startSecs = 0, maxSecs = 60) {
  const total = Math.max(0, Number(totalSecs) || 0)
  const start = Math.min(Math.max(0, Number(startSecs) || 0), Math.max(0, total - 0.5))
  const secs = Math.min(Math.max(1, Number(maxSecs) || 60), Math.max(0, total - start))
  return {
    start: Math.round(start * 10) / 10,
    secs: Math.round(secs * 10) / 10,
  }
}

export function formatBytes(value) {
  const bytes = Number(value) || 0
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(1) + ' MB'
  return (bytes / 1024 ** 3).toFixed(2) + ' GB'
}

function row(id, label, state, detail, fix = '') {
  return { id, label, state, detail, fix }
}

/** 文案本身的硬限制：超了必须改，导出会被挡住。 */
export function validateCopy(platformId, variant = {}, options = {}) {
  const platform = PLATFORMS[platformId]
  if (!platform) return []
  const checks = []
  if (platformId === 'xiaohongshu') {
    const title = String(variant.title ?? '').trim()
    const body = String(variant.body ?? '').trim()
    const tags = Array.isArray(variant.tags) ? variant.tags.filter(tag => String(tag).trim()) : []
    // 计数用码点，和界面 / countVariant 保持同一口径（emoji 只算 1 个字）
    const titleLen = [...title].length
    const bodyLen = [...body].length
    if (!title) checks.push(row('title', '小红书标题', 'error', '还没填', '写一个 20 字以内的标题'))
    else if (titleLen > platform.title.max) {
      checks.push(row('title', '小红书标题', 'error',
        titleLen + '/' + platform.title.max + ' 字',
        '删掉 ' + (titleLen - platform.title.max) + ' 个字'))
    } else checks.push(row('title', '小红书标题', 'ok', titleLen + '/' + platform.title.max + ' 字'))

    if (!body) checks.push(row('body', '小红书正文', 'error', '还没填', '写 300–600 字，分段'))
    else if (bodyLen > platform.body.max) {
      checks.push(row('body', '小红书正文', 'error',
        bodyLen + '/' + platform.body.max + ' 字',
        '删掉 ' + (bodyLen - platform.body.max) + ' 个字'))
    } else checks.push(row('body', '小红书正文', 'ok', bodyLen + '/' + platform.body.max + ' 字'))

    checks.push(row('tags', '小红书话题', tags.length > platform.tags.max ? 'error' : 'ok',
      tags.length + '/' + platform.tags.max + ' 个',
      tags.length > platform.tags.max ? '留 ' + platform.tags.max + ' 个以内' : ''))

    const comment = String(variant.comment ?? '').trim()
    const commentLen = [...comment].length
    if (commentLen > platform.comment.max) {
      checks.push(row('comment', '小红书置顶评论', 'error',
        commentLen + '/' + platform.comment.max + ' 字',
        '删掉 ' + (commentLen - platform.comment.max) + ' 个字'))
    } else if (comment) {
      checks.push(row('comment', '小红书置顶评论', 'ok', commentLen + '/' + platform.comment.max + ' 字'))
    } else if (/置顶评论|置顶留言/.test(body)) {
      checks.push(row('comment', '小红书置顶评论', 'warn',
        '正文提到置顶评论，但评论还没写', '把装法/仓库地址写进置顶评论，发布后再贴'))
    }
  } else if (platformId === 'bilibili') {
    const title = String(variant.title ?? '').trim()
    const description = String(variant.description ?? '').trim()
    const tags = Array.isArray(variant.tags) ? variant.tags.map(tag => String(tag).trim()).filter(Boolean) : []
    const titleLen = [...title].length
    const descriptionLen = [...description].length
    if (!title) checks.push(row('title', 'B站标题', 'error', '还没填', '写一个 80 字以内的标题'))
    else if (titleLen > platform.title.max) {
      checks.push(row('title', 'B站标题', 'error', `${titleLen}/${platform.title.max} 字`, `删掉 ${titleLen - platform.title.max} 个字`))
    } else checks.push(row('title', 'B站标题', 'ok', `${titleLen}/${platform.title.max} 字`))

    if (!description) checks.push(row('description', 'B站简介', 'error', '还没填', '写 300–800 字简介'))
    else if (descriptionLen > platform.description.max) {
      checks.push(row('description', 'B站简介', 'error', `${descriptionLen}/${platform.description.max} 字`, `删掉 ${descriptionLen - platform.description.max} 个字`))
    } else checks.push(row('description', 'B站简介', 'ok', `${descriptionLen}/${platform.description.max} 字`))

    if (tags.length > platform.tags.max) {
      checks.push(row('tags', 'B站标签', 'error', `${tags.length}/${platform.tags.max} 个`, '删掉多余标签'))
    } else if (tags.length < 3) {
      checks.push(row('tags', 'B站标签', 'warn', `${tags.length}/${platform.tags.max} 个`, '建议至少 3 个'))
    } else checks.push(row('tags', 'B站标签', 'ok', `${tags.length}/${platform.tags.max} 个`))
  } else if (platformId === 'youtube') {
    const title = String(variant.title ?? '').trim()
    // 「还没填」要看模型写的原始正文：有章节 + AI 披露时拼装结果永远非空
    const bodyText = String(variant.description ?? '').trim()
    const description = youtubeDescription(variant, options)
    const tags = Array.isArray(variant.tags) ? variant.tags.map(tag => String(tag).trim()).filter(Boolean) : []
    const titleLen = [...title].length
    const descriptionLen = [...description].length
    const tagChars = tags.join(',').length
    const chapters = options.chapters ?? []
    if (!title) checks.push(row('title', 'YouTube 标题', 'error', '还没填', '写一个 100 字符以内的标题'))
    else if (titleLen > platform.title.max) {
      checks.push(row('title', 'YouTube 标题', 'error', `${titleLen}/${platform.title.max} 字符`, `删掉 ${titleLen - platform.title.max} 个字符`))
    } else checks.push(row('title', 'YouTube 标题', 'ok', `${titleLen}/${platform.title.max} 字符`))

    if (!bodyText) checks.push(row('description', 'YouTube 描述', 'error', '还没填', '写 300–800 字描述'))
    else if (descriptionLen > platform.description.max) {
      checks.push(row('description', 'YouTube 描述', 'error', `${descriptionLen}/${platform.description.max} 字符`, `删掉 ${descriptionLen - platform.description.max} 个字符`))
    } else checks.push(row('description', 'YouTube 描述', 'ok', `${descriptionLen}/${platform.description.max} 字符`))

    if (tags.length > platform.tags.max) {
      checks.push(row('tags', 'YouTube 标签', 'error', `${tags.length}/${platform.tags.max} 个`, '删掉多余标签'))
    } else if (tags.length < 3) {
      checks.push(row('tags', 'YouTube 标签', 'warn', `${tags.length}/${platform.tags.max} 个`, '建议至少 3 个'))
    } else checks.push(row('tags', 'YouTube 标签', 'ok', `${tags.length}/${platform.tags.max} 个`))
    if (tagChars > platform.tags.maxChars) {
      checks.push(row('tag-chars', 'YouTube 标签长度', 'error', `${tagChars}/${platform.tags.maxChars} 字符`, '删短标签'))
    }

    if (chapters.length < platform.chapters.min) {
      checks.push(row('chapters', 'YouTube 章节', 'warn', `${chapters.length} 条`, '少于 3 条，YouTube 不会显示章节'))
    } else if (!chapters.length || chapters[0].start > 0.5) {
      checks.push(row('chapters', 'YouTube 章节', 'warn', '第一条不是 0:00', '把第一条对到片头'))
    } else {
      checks.push(row('chapters', 'YouTube 章节', 'ok', `${chapters.length} 条`))
    }
  } else {
    const posts = xPosts(variant)
    if (!posts.length || !posts.some(post => post.trim())) {
      checks.push(row('text', 'X 正文', 'error', '还没填', '写一条 280 加权字符以内的帖子'))
    } else {
      if (posts.length > (platform.thread?.maxPosts ?? 5)) {
        checks.push(row('thread', 'X thread 条数', 'error',
          posts.length + '/' + (platform.thread?.maxPosts ?? 5) + ' 条', '拆成主页长文或删掉多余回复'))
      }
      posts.forEach((post, index) => {
        const label = posts.length === 1 ? 'X 正文' : index === 0 ? 'X 主帖' : 'X 回复 ' + index
        const weighted = weightedLength(post)
        if (!post.trim()) {
          checks.push(row('post-' + index, label, 'error', '还没填', '补上这条内容'))
        } else if (weighted > platform.text.maxWeighted) {
          checks.push(row('post-' + index, label, 'error',
            weighted + '/' + platform.text.maxWeighted + '（加权）',
            '中文按 2 计重，得再删一些'))
        } else {
          checks.push(row('post-' + index, label, 'ok', weighted + '/' + platform.text.maxWeighted + '（加权）'))
        }
      })
    }
  }
  return checks
}

/**
 * 视频维度的检查：尺寸/时长/大小。
 * 超出平台上限只警告不阻断——Premium 账号能发更长，用户自己判断。
 */
export function validateVideo(platformId, video = {}) {
  const platform = PLATFORMS[platformId]
  if (!platform || !video || typeof video !== 'object') return []
  const checks = []
  const width = Number(video.width) || platform.video.width
  const height = Number(video.height) || platform.video.height
  const secs = Number(video.secs) || 0
  const bytes = Number(video.bytes) || 0
  checks.push(row('video', '视频', 'ok',
    width + '×' + height + ' · ' + (secs ? formatDuration(secs) : '时长未知') + ' · ' + formatBytes(bytes)))
  if (secs <= 0) {
    checks.push(row('video-secs', '视频时长', 'warn',
      '读不出时长', '重新合成一次或检查 ffprobe；导出前无法核对平台时长上限'))
  }
  // 按平台期望的比例判断：YouTube 要 16:9，小红书/X 要 9:16，不能一律把横屏当问题
  const expectedPortrait = Number(platform.video.height) > Number(platform.video.width)
  const isLandscape = width > height
  const isPortrait = height > width
  if ((expectedPortrait && isLandscape) || (!expectedPortrait && isPortrait)) {
    checks.push(row('video-ratio', '画面比例', 'warn',
      width + '×' + height + (isLandscape ? ' 是横屏' : ' 是竖屏'),
      platform.label + ' 建议 ' + platform.video.ratio))
  }
  if (secs > 0 && secs > platform.video.maxSecs) {
    checks.push(row('video-secs', '视频时长', 'warn',
      formatDuration(secs) + ' / ' + formatDuration(platform.video.maxSecs),
      platformId === 'x' ? '非 Premium 上限 2:20；Premium 可忽略，否则切条' : '超过平台推荐上限，建议切条'))
  }
  if (bytes > platform.video.maxBytes) {
    checks.push(row('video-bytes', '视频大小', 'warn',
      formatBytes(bytes) + ' / ' + formatBytes(platform.video.maxBytes), '压缩后再传'))
  }
  return checks
}

export function normalizeTargets(value, allowed = DEFAULT_TARGETS) {
  const list = Array.isArray(value) ? value.map(String) : []
  const pool = Array.isArray(allowed) && allowed.length ? allowed : DEFAULT_TARGETS
  const hit = pool.filter(id => list.includes(id))
  return hit.length ? hit : [...pool]
}

export function emptyVariant(platformId) {
  if (platformId === 'xiaohongshu') return { title: '', body: '', tags: [], comment: '' }
  if (platformId === 'youtube' || platformId === 'bilibili') return { title: '', description: '', tags: [], alteredContent: true }
  return { text: '', posts: [] }
}

/** 某个平台的文案是否为空。多平台生成时用来判断“模型漏了哪个平台”，避免拿空串覆盖旧文案。 */
export function variantIsEmpty(platformId, variant = {}) {
  if (platformId === 'x') return xPosts(variant).every(post => !String(post).trim())
  if (platformId === 'youtube' || platformId === 'bilibili') return !String(variant.title ?? '').trim() && !String(variant.description ?? '').trim()
  return !String(variant.title ?? '').trim() && !String(variant.body ?? '').trim()
}

function textOf(value, max) {
  return String(value ?? '').slice(0, max).replace(/^\s+|\s+$/g, '')
}

/** 只收界面会用的字段，别把用户乱塞的结构写进 publish.json。 */
export function sanitizeVariant(platformId, input = {}) {
  if (platformId === 'youtube' || platformId === 'bilibili') {
    const tags = []
    for (const tag of Array.isArray(input.tags) ? input.tags : []) {
      const text = String(tag ?? '').replace(/^#+/, '').trim().slice(0, 30)
      if (text && !tags.includes(text)) tags.push(text)
    }
    return {
      title: textOf(input.title, 300),
      description: textOf(input.description, 20000),
      // 和视频号一样多留一点：超限交给 validateCopy 标红，而不是保存时静默吞掉
      tags: tags.slice(0, 20),
      alteredContent: input.alteredContent !== false,
    }
  }
  if (platformId === 'xiaohongshu') {
    const tags = Array.isArray(input.tags) ? input.tags : []
    const cleanTags = []
    for (const tag of tags) {
      const text = String(tag ?? '').replace(/^#+/, '').trim().slice(0, 30)
      if (text && !cleanTags.includes(text)) cleanTags.push(text)
    }
    return {
      title: textOf(input.title, 200),
      body: textOf(input.body, 5000),
      tags: cleanTags.slice(0, 20),
      comment: textOf(input.comment, 5000),
    }
  }
  const text = textOf(input.text, 5000)
  // 空回复也保留：用户点“加一条回复”后先保存、再补字是正常路径，不能在保存时吞掉占位。
  const posts = (Array.isArray(input.posts) ? input.posts : [])
    .map(post => textOf(post, 5000))
    .slice(0, PLATFORMS.x.thread?.maxPosts ?? 5)
  const finalPosts = posts.length ? posts : (text ? [text] : [])
  return { text: finalPosts[0] ?? '', posts: finalPosts }
}

export function composeCopy(platformId, variant = {}, options = {}) {
  if (platformId === 'youtube') return youtubeDescription(variant, options)
  if (platformId === 'bilibili') {
    const title = String(variant.title ?? '').trim()
    const description = String(variant.description ?? '').trim()
    const tags = (Array.isArray(variant.tags) ? variant.tags : []).map(tag => '#' + String(tag).trim()).filter(tag => tag.length > 1)
    return [title, description, tags.length ? tags.join(' ') : ''].filter(Boolean).join('\n\n')
  }
  if (platformId === 'xiaohongshu') {
    const parts = []
    const title = String(variant.title ?? '').trim()
    const body = String(variant.body ?? '').trim()
    const tags = (Array.isArray(variant.tags) ? variant.tags : [])
      .map(tag => '#' + String(tag).trim())
      .filter(tag => tag.length > 1)
    if (title) parts.push(title)
    if (body) parts.push(body)
    if (tags.length) parts.push(tags.join(' '))
    return parts.join('\n\n')
  }
  const posts = xPosts(variant).map(post => String(post).trim())
  if (posts.length <= 1) return posts[0] ?? ''
  return posts.map((post, index) => (index === 0 ? '【主帖】\n' : '【回复 ' + index + '】\n') + post).join('\n\n')
}

export function emptyPublish() {
  const variants = {}
  for (const id of PLATFORM_ORDER) variants[id] = emptyVariant(id)
  return {
    schemaVersion: 1,
    updatedAt: null,
    targets: [...DEFAULT_TARGETS],
    variants,
    cover: null,
    coverYoutube: null,
    coverBilibili: null,
    // 横屏母版派生的小红书竖版成片；竖屏项目本身就不用再生成
    vertical: null,
    clip: null,
    cards: [],
    exports: [],
    records: [],
    revisions: [],
  }
}

const REVISION_SCOPES = new Set(['title', 'body', 'coverText'])
const REVISION_STATUS = new Set(['proposed', 'accepted', 'rejected', 'reverted'])

function textSlice(value, max) {
  return String(value ?? '').slice(0, max)
}

function revisionBefore(value, scope) {
  const src = value && typeof value === 'object' ? value : {}
  const out = {}
  if (scope.includes('title')) out.title = textSlice(src.title, 5000)
  if (scope.includes('body')) out.body = textSlice(src.body, 20000)
  if (scope.includes('coverText')) out.coverText = textSlice(src.coverText, 100)
  return out
}

function revisionAfter(value, scope) {
  const src = value && typeof value === 'object' ? value : {}
  const out = {}
  if (scope.includes('title')) out.title = textSlice(src.title, 5000)
  if (scope.includes('body')) out.body = textSlice(src.body, 20000)
  if (scope.includes('coverText')) {
    out.coverTexts = (Array.isArray(src.coverTexts) ? src.coverTexts : [])
      .map(text => textSlice(text, 100).trim())
      .filter(Boolean)
      .slice(0, 5)
  }
  return out
}

function normalizeRevision(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const scope = (Array.isArray(src.scope) ? src.scope : []).filter(id => REVISION_SCOPES.has(id))
  const uniqScope = [...new Set(scope)]
  if (!uniqScope.length) return null
  const status = REVISION_STATUS.has(src.status) ? src.status : 'proposed'
  return {
    id: textSlice(src.id, 80),
    at: typeof src.at === 'string' ? src.at : null,
    scope: uniqScope,
    feedback: textSlice(src.feedback, 500),
    status,
    before: revisionBefore(src.before, uniqScope),
    after: revisionAfter(src.after, uniqScope),
    model: textSlice(src.model, 100),
    note: textSlice(src.note, 300),
    appliedAt: typeof src.appliedAt === 'string' ? src.appliedAt : null,
  }
}

/** 老项目没有 publish.json，读出来也要是完整结构，不需要迁移。 */
export function normalizePublish(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const next = emptyPublish()
  if (typeof src.schemaVersion === 'number') next.schemaVersion = src.schemaVersion
  if (typeof src.updatedAt === 'string') next.updatedAt = src.updatedAt
  // 老文件带 youtube/bilibili 的按长视频三平台读；只带小红书/X 的仍旧回到默认双平台
  const targetList = Array.isArray(src.targets) ? src.targets.map(String) : []
  const targetHit = PLATFORM_ORDER.filter(id => targetList.includes(id))
  const hasLong = targetHit.includes('youtube') || targetHit.includes('bilibili')
  next.targets = hasLong ? ['xiaohongshu', 'youtube', 'bilibili'] : [...DEFAULT_TARGETS]
  for (const id of PLATFORM_ORDER) {
    const base = emptyVariant(id)
    next.variants[id] = sanitizeVariant(id, { ...base, ...(src.variants?.[id] ?? {}) })
  }
  if (src.cover && typeof src.cover === 'object' && typeof src.cover.path === 'string') {
    next.cover = {
      path: src.cover.path,
      title: String(src.cover.title ?? '').slice(0, 100),
      width: Number(src.cover.width) || PLATFORMS.xiaohongshu.cover.width,
      height: Number(src.cover.height) || PLATFORMS.xiaohongshu.cover.height,
      at: typeof src.cover.at === 'string' ? src.cover.at : null,
      sourceRef: typeof src.cover.sourceRef === 'string' ? src.cover.sourceRef.slice(0, 300) : '',
      layout: src.cover.layout === 'top' ? 'top' : 'bottom',
      fontScale: Math.min(1.6, Math.max(0.6, Number(src.cover.fontScale) || 1)),
      textSource: src.cover.textSource === 'manual' ? 'manual' : 'auto',
    }
  }
  if (src.coverYoutube && typeof src.coverYoutube === 'object' && typeof src.coverYoutube.path === 'string') {
    const c = src.coverYoutube
    next.coverYoutube = {
      path: c.path,
      title: String(c.title ?? '').slice(0, 100),
      headline: String(c.headline ?? c.title ?? '').slice(0, 40),
      subline: String(c.subline ?? '').slice(0, 40),
      badge: String(c.badge ?? '').slice(0, 24),
      style: ['right', 'left', 'top'].includes(c.style) ? c.style : 'right',
      width: Number(c.width) || PLATFORMS.youtube.cover.width,
      height: Number(c.height) || PLATFORMS.youtube.cover.height,
      at: typeof c.at === 'string' ? c.at : null,
      sourceRef: typeof c.sourceRef === 'string' ? c.sourceRef.slice(0, 300) : '',
      layout: c.layout === 'top' ? 'top' : 'bottom',
      fontScale: Math.min(1.6, Math.max(0.6, Number(c.fontScale) || 1)),
      textSource: c.textSource === 'manual' ? 'manual' : 'auto',
    }
  }
  if (src.coverBilibili && typeof src.coverBilibili === 'object' && typeof src.coverBilibili.path === 'string') {
    const c = src.coverBilibili
    next.coverBilibili = {
      path: c.path,
      title: String(c.title ?? '').slice(0, 100),
      headline: String(c.headline ?? c.title ?? '').slice(0, 40),
      subline: String(c.subline ?? '').slice(0, 40),
      badge: String(c.badge ?? '').slice(0, 24),
      style: ['right', 'left', 'top'].includes(c.style) ? c.style : 'right',
      width: Number(c.width) || PLATFORMS.bilibili.cover.width,
      height: Number(c.height) || PLATFORMS.bilibili.cover.height,
      at: typeof c.at === 'string' ? c.at : null,
      sourceRef: typeof c.sourceRef === 'string' ? c.sourceRef.slice(0, 300) : '',
      layout: c.layout === 'top' ? 'top' : 'bottom',
      fontScale: Math.min(1.6, Math.max(0.6, Number(c.fontScale) || 1)),
      textSource: c.textSource === 'manual' ? 'manual' : 'auto',
    }
  }
  if (src.vertical && typeof src.vertical === 'object' && typeof src.vertical.path === 'string' && src.vertical.path) {
    const v = src.vertical
    next.vertical = {
      path: v.path.slice(0, 300),
      width: Number(v.width) || PLATFORMS.xiaohongshu.video.width,
      height: Number(v.height) || PLATFORMS.xiaohongshu.video.height,
      secs: Math.max(0, Number(v.secs) || 0),
      bytes: Math.max(0, Number(v.bytes) || 0),
      at: typeof v.at === 'string' ? v.at : null,
      sourcePath: typeof v.sourcePath === 'string' ? v.sourcePath.slice(0, 300) : '',
      sourceRenderAt: typeof v.sourceRenderAt === 'string' ? v.sourceRenderAt : null,
      subtitles: v.subtitles !== false,
    }
  }
  if (src.clip && typeof src.clip === 'object' && typeof src.clip.path === 'string' && src.clip.path) {
    next.clip = {
      path: src.clip.path.slice(0, 300),
      start: Math.max(0, Number(src.clip.start) || 0),
      secs: Math.max(0, Number(src.clip.secs) || 0),
      at: typeof src.clip.at === 'string' ? src.clip.at : null,
    }
  }
  next.cards = Array.isArray(src.cards)
    ? src.cards
      .filter(card => card && typeof card === 'object' && typeof card.path === 'string' && card.path)
      .slice(0, 12)
      .map((card, index) => ({
        path: card.path.slice(0, 300),
        title: String(card.title ?? '').slice(0, 100),
        kind: card.kind === 'cover' ? 'cover' : 'segment',
        index: index + 1,
        at: typeof card.at === 'string' ? card.at : null,
      }))
    : []
  next.exports = Array.isArray(src.exports)
    ? src.exports.filter(item => item && typeof item === 'object').slice(-20).map(item => ({
      at: typeof item.at === 'string' ? item.at : null,
      stamp: String(item.stamp ?? ''),
      dir: String(item.dir ?? ''),
      targets: normalizeTargets(item.targets, PLATFORM_ORDER),
    }))
    : []
  next.records = Array.isArray(src.records)
    ? src.records.filter(item => item && PLATFORMS[item.platform]).map(item => ({
      platform: item.platform,
      status: item.status === 'published' ? 'published' : 'pending',
      url: String(item.url ?? '').slice(0, 500),
      note: String(item.note ?? '').slice(0, 500),
      at: typeof item.at === 'string' ? item.at : null,
      metrics: item.metrics && typeof item.metrics === 'object' ? item.metrics : {},
    }))
    : []
  next.revisions = Array.isArray(src.revisions)
    ? src.revisions.map(normalizeRevision).filter(Boolean).slice(-30)
    : []
  return next
}
