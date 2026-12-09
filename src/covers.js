import { execFile } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const YEAR_RANGE = /((?:19|20)\d{2})\s*(?:-|–|—|~|至|to)\s*((?:19|20)\d{2})/i
const EMPTY_FRAME = /空无一人|无人|没有人|空旷|empty/i
const PERSON = /马云|人物|男子|女子|女孩|男孩|士兵|老人|青年|记者|主持人|person|man|woman|boy|girl|soldier|narrator/i
const ACTION = /站|走|坐|握|画|看|写|拿|推|递|指|转身|正在|holding|standing|walking|writing|pointing|drawing/i
const CLOSE = /近景|特写|close|medium/i
const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
const CJK_FONT = process.env.PICTURE_DESK_FONT || process.env.STORY_DESK_FONT || '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
const LATIN_FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

function clampText(text, max, language) {
  const chars = [...text]
  if (chars.length <= max) return text
  if (language === 'en') {
    const words = text.split(/\s+/)
    const kept = []
    for (const word of words) {
      const next = [...kept, word].join(' ')
      if ([...next].length > max - 1) break
      kept.push(word)
    }
    return `${kept.join(' ') || chars.slice(0, max - 1).join('')}…`
  }
  return `${chars.slice(0, max - 1).join('')}…`
}

function stripKnownSeriesWords(text, language) {
  const value = String(text ?? '').trim()
  if (language === 'en') {
    return value
      .replace(/^the\s+entire\s+history\s+of\s+/i, '')
      .replace(/\s+in\s+\d+\s+minutes?$/i, '')
      .trim()
  }
  return value
    .replace(/^(.+?)的整个历史[，,]\s*\d+\s*分钟讲完$/u, '$1')
    .replace(/\s+\d+\s*分钟讲完$/u, '')
    .trim()
}

/**
 * 封面只放能一眼扫完的主标题、年份和徽章。
 * 优先用冷开场标题做钩子（「182 亿的罚单」比「阿里巴巴」有点击欲）；
 * 没有钩子才退回视频标题里的实体名。输出不依赖项目状态，便于测试和复用。
 */
export function deriveCoverCopy({ title, angle = '', language = 'zh', years, hook = '' } = {}) {
  const lang = language === 'en' ? 'en' : 'zh'
  const source = String(title ?? '').replace(/\s+/g, ' ').trim()
  const match = YEAR_RANGE.exec(source)
  const explicit = Array.isArray(years) && years.length >= 2
    ? [Number(years[0]), Number(years[1])]
    : null
  const range = explicit
    ? explicit
    : match
      ? [Number(match[1]), Number(match[2])]
      : null
  const subline = range ? `${range[0]} → ${range[1]}` : ''
  const badge = range && range[1] >= range[0]
    ? `${range[1] - range[0]}${lang === 'en' ? ' YEARS' : ' 年'}`
    : ''

  // 钩子可以放两行；实体名只放一行，避免主标题变成一串公司全称。
  const maxOneLine = lang === 'en' ? 20 : 12
  const maxHook = lang === 'en' ? 36 : 24
  const wanted = String(hook ?? '').replace(/\s+/g, ' ').trim()

  let headline = wanted ? stripKnownSeriesWords(wanted, lang) : ''
  if (!headline) {
    let sourceHeadline = source
    const cut = range ? source.search(YEAR_RANGE) : -1
    if (cut >= 0) sourceHeadline = source.slice(0, cut)
    sourceHeadline = sourceHeadline
      .replace(/^[\s:：—–-]+|[\s:：—–-]+$/g, '')
      .replace(/\s*[:：]\s*.*$/, '')
      .replace(/\s*[—–-]\s*$/g, '')
      .trim()
    headline = stripKnownSeriesWords(sourceHeadline, lang)
    if (!headline) headline = String(angle ?? '').replace(/\s+/g, ' ').trim()
  }
  if (lang === 'en') headline = headline.toUpperCase()
  headline = clampText(headline, wanted ? maxHook : maxOneLine, lang)
  return { headline, subline, badge }
}

/**
 * 给 H3 封面底图的默认提示词：主体在左、信息区在右，禁止文字。
 * 右侧 30% 必须是纯深色竖条——封面排版会在那里压标题，底图不能有高对比物件。
 */
export function buildCoverBackgroundPrompt({ title = '', topic = '', angle = '', language = 'zh' } = {}) {
  const subject = String(topic || title || angle || '').replace(/\s+/g, ' ').trim()
  if (language === 'en') {
    const about = subject || 'a company history'
    return `Flat 2D explainer YouTube thumbnail background for a video about: ${about}. Composition: on the left 40%, a middle-aged entrepreneur in a dark suit beside a whiteboard with a rising bar chart; in the center 30%, a stack of gold coins and a wooden judge gavel, with a cloud data center and a city skyline behind; the right 30% is a solid dark navy vertical panel from top to bottom with no objects, reserved for a title. Bold uniform black outlines, flat unshaded colors, clean composition, high contrast, no text, no letters, no numbers, no watermark.`
  }
  const about = subject || '一段公司史'
  return `扁平 2D 解说风格 YouTube 封面底图，主题：${about}。构图：左侧 40% 一位穿深色西装的中年企业家站在白板旁，白板上有上升柱状图；中间 30% 一叠金币和一把木制法槌，背景是云机房和城市天际线；右侧 30% 是纯深蓝竖向信息区，从上到下没有物件，留给标题。统一粗黑描边，平涂，高对比，不要文字、字母、数字、水印。`
}

/**
 * 封面优先挑有主体的镜头。建立镜头常是空房间，视觉信息量最低，
 * 即使排在第一位也不该成为默认封面。
 */
export function pickYouTubeCoverImage(item = {}) {
  const names = (item.anchors ?? [])
    .filter(row => !row?.kind || row.kind === 'person')
    .map(row => String(row?.name ?? '').trim())
    .filter(Boolean)
  let fallback = ''
  let best = null
  let bestScore = Number.NEGATIVE_INFINITY

  for (const segment of (item.segments ?? []).slice(0, 3)) {
    if (!fallback && segment?.imagePath) fallback = segment.imagePath
    const shots = Array.isArray(segment?.shots) && segment.shots.length
      ? segment.shots
      : [{ imagePath: segment?.imagePath, prompt: segment?.imagePrompt }]
    for (const shot of shots) {
      if (!fallback && shot?.imagePath) fallback = shot.imagePath
      if (!shot?.imagePath) continue
      const text = `${shot.prompt ?? ''} ${shot.desc ?? ''} ${shot.text ?? ''}`
      let score = 0
      if (EMPTY_FRAME.test(text)) score -= 8
      if (PERSON.test(text)) score += 4
      if (ACTION.test(text)) score += 2
      if (CLOSE.test(text)) score += 2
      for (const name of names) {
        if (name && text.includes(name)) score += 5
      }
      if (score > bestScore) {
        bestScore = score
        best = shot.imagePath
      }
    }
  }

  if (bestScore > 0 && best) return best
  for (const segment of item.segments ?? []) {
    if (segment?.imagePath) return segment.imagePath
    const shot = (segment?.shots ?? []).find(row => row?.imagePath)
    if (shot?.imagePath) return shot.imagePath
  }
  return fallback
}

/** 封面主标题最多两行；长词不硬切，剩余内容在第二行收尾。 */
export function wrapCoverHeadline(text, language = 'zh') {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!value) return ['']
  const lang = language === 'en' ? 'en' : 'zh'
  const chars = [...value]
  const maxOneLine = lang === 'en' ? 11 : 6
  if (chars.length <= maxOneLine) return [value]
  if (lang === 'en') {
    const words = value.split(' ')
    if (words.length === 1) return [value]
    let best = null
    for (let i = 1; i < words.length; i += 1) {
      const left = words.slice(0, i).join(' ')
      const right = words.slice(i).join(' ')
      const score = Math.abs([...left].length - [...right].length)
      if (!best || score < best.score) best = { left, right, score }
    }
    return [best.left, best.right]
  }
  const split = Math.ceil(chars.length / 2)
  return [chars.slice(0, split).join(''), chars.slice(split).join('')]
}

function escapeFilterPath(path) {
  return String(path)
    .replace(/\\/g, '/')
    .replace(/:/g, '\\\\:')
    .replace(/'/g, "\\\\\\'")
    .replace(/([,;\[\]])/g, '\\$1')
}

function even(value) {
  const n = Math.round(Number(value) || 0)
  return n % 2 === 0 ? n : n + 1
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function textFilter({ font, file, size, color, x, y, border, lineSpacing = 0 }) {
  return [
    'drawtext=fontfile=' + escapeFilterPath(font),
    'textfile=' + escapeFilterPath(file),
    'fontsize=' + size,
    'fontcolor=' + color,
    'borderw=' + border,
    'bordercolor=black@0.95',
    'line_spacing=' + lineSpacing,
    'x=' + x,
    'y=' + y,
  ].join(':')
}

/**
 * 生成宽幅封面（YouTube 1280×720 / B站 1200×900）。文字走 textfile，避免
 * 中文、箭头和冒号在 ffmpeg filtergraph 里被当成语法字符。
 */
export async function renderYouTubeCover({
  source,
  output,
  workDir,
  copy = {},
  style = 'right',
  width = 1280,
  height = 720,
  signal,
} = {}) {
  const headline = String(copy.headline ?? '').trim()
  if (!source) throw new Error('封面底图不能为空')
  if (!headline) throw new Error('封面主标题不能为空')
  const w = even(width)
  const h = even(height)
  const layout = ['right', 'left', 'top'].includes(style) ? style : 'right'
  const subline = String(copy.subline ?? '').trim()
  const badge = String(copy.badge ?? '').trim()
  const han = /\p{Script=Han}/u.test(headline + subline + badge)
  const font = han ? CJK_FONT : LATIN_FONT
  const headlineLines = wrapCoverHeadline(headline, han ? 'zh' : 'en')
  const headlineText = headlineLines.join('\n')
  const stamp = `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  await mkdir(workDir, { recursive: true })
  const files = {
    headline: join(workDir, `youtube-cover-${stamp}-headline.txt`),
    subline: join(workDir, `youtube-cover-${stamp}-subline.txt`),
    badge: join(workDir, `youtube-cover-${stamp}-badge.txt`),
  }

  // B站 4:3 封面在外站会按 16:9 再裁一次：把文字面板压进中间安全区，标题才不会被切头。
  const safeTop = Math.max(0, Math.round((h - Math.min(h, (w * 9) / 16)) / 2))
  const panelX = layout === 'right' ? Math.round(w * 0.62) : layout === 'left' ? 36 : 24
  const panelY = layout === 'top' ? Math.max(22, safeTop) : Math.max(28, safeTop)
  const panelW = layout === 'top' ? w - 48 : layout === 'right' ? Math.round(w * 0.34) : Math.round(w * 0.40)
  const panelH = layout === 'top' ? 300 : Math.round(h * 0.45)
  const innerX = layout === 'top' ? panelX + 36 : panelX + 38
  const innerW = panelW - (layout === 'top' ? 72 : 58)
  const sublineSize = layout === 'top' ? 44 : 56
  const badgeSize = layout === 'top' ? 27 : 31
  const headlineLen = Math.max(1, ...headlineLines.map(line => [...line].length))
  const widthSize = Math.floor(innerW * (han ? 0.92 : 1.18) / headlineLen)
  const verticalReserve = 38 + (subline ? sublineSize + 12 : 0) + (badge ? badgeSize : 0)
  const lineFactor = headlineLines.length + 0.12 * (headlineLines.length - 1)
  const heightSize = Math.floor((panelH - verticalReserve) / lineFactor)
  const headlineSize = clamp(
    Math.min(widthSize, heightSize),
    layout === 'top' ? 42 : 28,
    layout === 'top' ? 118 : 124,
  )
  const lineSpacing = Math.round(headlineSize * 0.12)
  const headlineY = panelY + (layout === 'top' ? 28 : 24)
  const sublineY = headlineY + headlineSize * headlineLines.length
    + lineSpacing * (headlineLines.length - 1) + 14
  const badgeY = sublineY + sublineSize + 12
  const centered = layout === 'top'
  const textX = centered ? '(w-text_w)/2' : String(innerX)

  const filters = [
    `scale=${w}:${h}:force_original_aspect_ratio=increase`,
    `crop=${w}:${h}`,
    'eq=contrast=1.08:saturation=1.12:brightness=-0.04',
    'vignette=PI/5',
    `drawbox=x=${panelX}:y=${panelY}:w=${panelW}:h=${panelH}:color=black@0.48:t=fill`,
    layout === 'top'
      ? `drawbox=x=${panelX}:y=${panelY}:w=${panelW}:h=9:color=#ffcc33:t=fill`
      : `drawbox=x=${panelX}:y=${panelY}:w=10:h=${panelH}:color=#ffcc33:t=fill`,
    textFilter({
      font, file: files.headline, size: headlineSize, color: '#ffd84d',
      x: textX, y: String(headlineY), border: 8, lineSpacing,
    }),
  ]
  if (subline) {
    filters.push(textFilter({
      font, file: files.subline, size: sublineSize, color: 'white',
      x: textX, y: String(sublineY), border: 5,
    }))
  }
  if (badge) {
    filters.push(textFilter({
      font, file: files.badge, size: badgeSize, color: '#ffcc33',
      x: textX, y: String(badgeY), border: 3,
    }))
  }

  try {
    await writeFile(files.headline, headlineText, 'utf8')
    await writeFile(files.subline, subline, 'utf8')
    await writeFile(files.badge, badge, 'utf8')
    await new Promise((resolve, reject) => {
      execFile(FFMPEG, [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', source,
        '-vf', filters.join(','),
        '-frames:v', '1',
        output,
      ], { timeout: 60_000, maxBuffer: 8 * 1024 * 1024, signal },
      err => (err ? reject(new Error(`封面生成失败：${String(err.message).slice(0, 200)}`)) : resolve()))
    })
  } finally {
    await Promise.all(Object.values(files).map(file => rm(file, { force: true }).catch(() => {})))
  }
  return output
}
