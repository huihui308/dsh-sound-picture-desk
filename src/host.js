// dsh-sound-picture-desk 的 Host 半片：/sound-picture-desk 接口、项目状态、生成编排。
// 文案走 DSH 当前模型，旁白走 MiMo TTS，画面走本机/平台生图，成片走 ffmpeg。
import { appendFileSync, createReadStream, existsSync, mkdirSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { copyFile, cp, open, readdir, rename, stat, writeFile, readFile, rm, mkdir } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cpus, homedir } from 'node:os'
import { lookup as dnsLookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'

import { CHANNEL_PLATFORMS, DEFAULT_SETTINGS, STAGES, STAGE_LABEL, Store, dshHome, newId, normalizeSeriesRow, normalizeGroupRow, platformOfName, stageOf, groupNameFromSeries } from './store.js'
import { TONES, VISUAL_STYLES, expandOutline, generateOutline, styleLabel, writeColdOpenSegment, writeLongScript, writeScript } from './script.js'
import { inferChapterIndexes } from './chapters.js'
import { buildStyleSheetPrompt, styleSheetFile, styleSheetStyles } from './styleSheets.js'
import { STRUCTURES, normalizeStructuredOutline, structureList, structureOf } from './structures.js'
import { buildShotWritePrompt, buildShotWriteSystem, buildTranslatePrompt, buildTranslateSystem, groupShotsIntoSegments, normalizeShotLines, normalizeTranslatedOutline } from './derive.js'
import { runChecks } from './checks.js'
import { masterReviewState, normalizeStoryRow } from './stories.js'
import { TTS_PRESETS, TTS_VOICES, synthesize, testTtsChannel, voicesFor } from './tts.js'
import { encoderArgsSync, encoderInfo, maxParallelSessions, resolveEncoder } from './encoders.js'
import { IMAGE_PRESETS, aspectPhrase, generateImage, testImageChannel, withCompleteChinaMap } from './images.js'
import { buildAss, buildAssFromCues, buildSrt, burnSubtitles, concatShots, concatWithFade, mixBackgroundMusic, muxSegmentAudio, normalizeLoudness, parseSrt, planShotSlices, probeDuration, probePauses, renderEndCard, renderIntroCard, renderShot, renderShotClip, renderVerticalRendition, segmentSpan } from './render.js'
import { callModel, extractJson, modelInfo } from './llm.js'
import { LONG_IDEA_SYSTEM, SERIES_SYSTEM, buildIdeaPrompt, buildLongIdeaPrompt, buildSeriesPrompt, IDEA_SYSTEM, normalizeIdeaCandidates, normalizeLongIdeaCandidates, normalizeNewIdea, normalizeSeriesCandidate } from './ideas.js'
import { SHOT_BATCH, SHOT_BATCH_SYSTEM, SHOT_SYSTEM, SENTENCE_SHOT_SYSTEM, STRUCTURED_SENTENCE_PROMPT, auditSentencePrompt, buildBatchPrompt, buildSentenceBatchPrompt, buildSentenceShotSystem, buildShotPrompt, buildSingleSentencePrompt, compactDesc, fallbackSentencePrompt, mergeSentencePrompts, missingSentenceIndexes, normalizeBatchShots, normalizeFraming, normalizeSentencePrompts, normalizeShots, parseSentencePrompt, sentencePromptRepairIssues, visualAnchorDesc } from './shots.js'
import { splitBeats } from './sentences.js'
import { chapterTimeline, formatTimestamp, planCuts } from './timing.js'
import { chatTurn } from './chat.js'
import { cancelTask, isBusy, isTaskLocked, publicTask, startTask } from './jobs.js'
import { PLATFORMS, PLATFORM_ORDER, RULE_VERSION, clipWindow, composeCopy, countVariant, formatDuration, normalizeTargets, platformsForItem, sanitizeVariant, validateCopy, validateVideo, variantIsEmpty } from './publish/rules.js'
import { generateCopyVariants } from './publish/copy.js'
import { reviseCopy } from './publish/revise.js'
import { buildExport } from './publish/export.js'
import { buildCoverBackgroundPrompt, deriveCoverCopy, pickYouTubeCoverImage, renderYouTubeCover } from './covers.js'

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')
const MAX_JSON = 8_000_000
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.mp4': 'video/mp4', '.srt': 'text/plain; charset=utf-8', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8' }
const MEDIA_DIRS = new Set(['images', 'audio', 'renders', 'work', 'samples', 'anchors', 'candidates', 'shots-try', 'covers', 'clips', 'exports'])

/** ffmpeg/ffprobe 的口径与 encoders.js / render.js 一致：环境变量优先，旧名仍认。 */
const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
const FFPROBE = process.env.PICTURE_DESK_FFPROBE || process.env.STORY_DESK_FFPROBE || 'ffprobe'

function json(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBuffer(req, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('内容太大'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

/**
 * 解析请求体：空体按空对象处理；null / 数组 / 标量一律 400。
 * 直接返回 JSON.parse 的结果时，body 是字面 null 会让各分支 TypeError 变成 500。
 */
export function parseJsonBody(text) {
  const raw = String(text ?? '')
  if (!raw.trim()) return {}
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw Object.assign(new Error('请求不是有效的 JSON'), { status: 400 })
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('请求体必须是 JSON 对象'), { status: 400 })
  }
  return parsed
}

async function readJson(req) {
  const raw = await readBuffer(req, MAX_JSON)
  return parseJsonBody(raw.toString('utf8'))
}

/** 支持 Range，成片才能在页面里拖动进度条。 */
/**
 * 按文件头判断真实类型。生图服务常把 JPEG 直接回给我们，我们存成 .png，
 * 浏览器按 image/png 解码就会错乱——所以以字节为准，扩展名只作兜底。
 */
async function sniffType(file, fallback) {
  try {
    const handle = await open(file, 'r')
    try {
      const head = Buffer.alloc(12)
      await handle.read(head, 0, 12, 0)
      if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg'
      if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
      if (head.subarray(0, 4).toString('ascii') === 'RIFF' && head.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
      if (head.subarray(0, 3).toString('ascii') === 'GIF') return 'image/gif'
    } finally {
      await handle.close()
    }
  } catch {
    // 读不到就用扩展名
  }
  return fallback
}

/**
 * 媒体名解码：客户端对路径每一段做 encodeURIComponent，服务端不解码的话中文文件名（如音色试听）必 404。
 * 解码之后再拦 '..'、斜杠、反斜杠——%2e%2e 只有先解码才会现形。
 * 任何一段解出来不合法就返回 null。
 */
export function decodeMediaName(parts) {
  const list = Array.isArray(parts) ? parts : String(parts ?? '').split('/')
  const names = []
  for (const part of list) {
    let name = String(part ?? '')
    try {
      name = decodeURIComponent(name)
    } catch {
      // 非法转义按原值走，交给下面的字符校验
    }
    if (!name || name === '.' || name.includes('..') || name.includes('/') || name.includes('\\') || name.includes('\0')) return null
    names.push(name)
  }
  return names.join('/')
}

/**
 * 把文件流接到响应上。stat 成功之后文件仍可能被删（回收站清理、重写稿、并发任务），
 * 或 fd 被用尽——流上的 error 没人监听会变成未捕获异常，整个 Host 进程都会被拖垮。
 */
function pipeFile(res, stream) {
  stream.on('error', () => {
    if (res.headersSent) {
      res.destroy()
      return
    }
    // 前面按 stat 设过 content-length/etag，回 JSON 前要清掉，否则响应长度对不上客户端
    res.removeHeader('content-length')
    res.removeHeader('content-range')
    res.removeHeader('etag')
    json(res, 500, { error: '读取文件失败' })
  })
  // 客户端中止 / 拖动进度条会提前断开：把流销毁，别把 fd 挂在已断开的连接上
  res.on('close', () => stream.destroy())
  // 连接已经断了就别再往里写，否则响应的 error 事件没人接会变成进程级异常
  res.on('error', () => stream.destroy())
  if (res.destroyed || res.writableEnded) {
    stream.destroy()
    return
  }
  stream.pipe(res)
}

async function sendFile(req, res, file) {
  const type = MIME[extname(file).toLowerCase()]
  if (!type) return json(res, 404, { error: '不支持的文件类型' })
  let info
  try {
    info = await stat(file)
  } catch {
    return json(res, 404, { error: '文件不存在' })
  }
  // 文件名是固定的（s001.png / video.mp4），重出后会覆盖同名文件。
  // 用 ETag + no-cache 让浏览器每次回来问一句，改过才重新下，没改只回 304。
  const etag = `W/"${info.size}-${Math.floor(info.mtimeMs)}"`
  res.setHeader('etag', etag)
  res.setHeader('cache-control', 'private, no-cache')
  if (req.headers['if-none-match'] === etag) {
    res.statusCode = 304
    return res.end()
  }
  res.setHeader('content-type', await sniffType(file, type))
  res.setHeader('accept-ranges', 'bytes')
  res.setHeader('x-content-type-options', 'nosniff')
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1
    if (start >= info.size || start > end) {
      res.statusCode = 416
      res.setHeader('content-range', `bytes */${info.size}`)
      return res.end()
    }
    res.statusCode = 206
    res.setHeader('content-range', `bytes ${start}-${end}/${info.size}`)
    res.setHeader('content-length', end - start + 1)
    return pipeFile(res, createReadStream(file, { start, end }))
  }
  res.statusCode = 200
  res.setHeader('content-length', info.size)
  if (req.method === 'HEAD') return res.end()
  return pipeFile(res, createReadStream(file))
}

// ------------------------------------------------------------------ 状态视图

function findItem(state, id) {
  const item = state.items.find(row => row.id === id)
  if (!item) throw Object.assign(new Error('找不到这个项目'), { status: 404 })
  return item
}

/** 本进程或另一个 Host 进程正在跑这个项目：写操作要一起让路。 */
function taskBusy(itemId) {
  return isBusy(itemId) || isTaskLocked(itemId)
}

/**
 * 任务占用时的 409 错误：本窗口在跑 → 可以点「停止」；另一个 Host 持锁 → 本窗口停不了，
 * 只能去那个窗口完成或停止。两种情况的文案不能混，否则用户照提示点了「停止」却没反应。
 */
function busyConflictError(itemId, localMessage) {
  if (!taskBusy(itemId)) return null
  if (isBusy(itemId)) return Object.assign(new Error(localMessage), { status: 409 })
  return Object.assign(new Error('另一个窗口正在跑这个任务，请到那个窗口完成或停止（同一项目同时只能跑一个）'), { status: 409 })
}

/** 写路由统一拦截：任务跑着的时候改状态会和后台任务互相覆盖。 */
function assertNotBusy(itemId) {
  const conflict = busyConflictError(itemId, '项目正在跑任务，等结束再改；卡住就点「停止」')
  if (conflict) throw conflict
}

function segmentSummary(row, index) {
  return {
    id: row.id,
    idx: Number.isInteger(row.idx) ? row.idx : index,
    text: row.text,
    // 派生项目靠它把镜头映射回章节；前端改稿回写时也要原样带回，丢了就会全并到第 1 章。
    chapter: String(row.chapter ?? ''),
    // 冷开场用 cold-* 独立前缀；前端整批回写时也要原样带回。
    imagePrefix: String(row.imagePrefix ?? ''),
    imagePrompt: row.imagePrompt,
    imagePath: row.imagePath ?? null,
    imageLocked: row.imageLocked === true,
    candidates: Array.isArray(row.candidates) ? row.candidates : [],
    imageAt: row.imageAt ?? null,
    lastPrompt: row.lastPrompt ?? null,
    imageSize: row.imageSize ?? null,
    audioPath: row.audioPath ?? null,
    audioSecs: row.audioSecs ?? 0,
    shots: Array.isArray(row.shots)
      ? row.shots.map((shot, index) => ({
        id: shot.id,
        idx: Number.isInteger(shot.idx) ? shot.idx : index,
        text: shot.text,
        prompt: shot.prompt,
        promptSource: shot.promptSource ?? null,
        needsRepair: shot.needsRepair === true || sentencePromptRepairIssues(shot.prompt, shot.text).length > 0,
        imagePath: shot.imagePath ?? null,
        // 竖版图：同一句按 9:16 构图另出一张，供小红书/X 版本复用
        verticalImagePath: shot.verticalImagePath ?? null,
        verticalImageAt: shot.verticalImageAt ?? null,
        verticalImageSize: shot.verticalImageSize ?? null,
        lastPrompt: shot.lastPrompt ?? null,
        error: shot.error ?? null,
      }))
      : [],
    error: row.error ?? null,
  }
}

/** 给界面看的项目：附带派生阶段与各步骤完成度。 */
function itemView(item) {
  const segments = item.segments ?? []
  const voiced = segments.filter(row => row.audioPath && row.audioSecs > 0).length
  const shotsTotal = segments.reduce((sum, row) => sum + (Array.isArray(row.shots) ? row.shots.length : 0), 0)
  const imageTotal = segments.reduce((sum, row) => sum + (Array.isArray(row.shots) && row.shots.length ? row.shots.length : 1), 0)
  const imageDone = segments.reduce((sum, row) => sum + (Array.isArray(row.shots) && row.shots.length
    ? row.shots.filter(shot => shot.imagePath).length
    : (row.imagePath ? 1 : 0)), 0)
  const imaged = segments.filter(row => (Array.isArray(row.shots) && row.shots.length
    ? row.shots.every(shot => shot.imagePath)
    : row.imagePath)).length
  return {
    id: item.id,
    title: item.title,
    topic: item.topic ?? '',
    angle: item.angle ?? '',
    targetMinutes: item.targetMinutes ?? 5,
    format: item.format === 'long' || item.settings?.format === 'long' ? 'long' : 'short',
    language: item.language === 'en' ? 'en' : 'zh',
    seriesId: item.seriesId ?? null,
    episodeNo: Number(item.episodeNo) || null,
    // 故事层：母版没有 versionPlatform，版本才有
    storyId: item.storyId ?? null,
    variantPlatform: item.variantPlatform ?? null,
    derivedFrom: item.derivedFrom ?? null,
    derivedMode: item.derivedMode ?? null,
    shotPlanCount: Array.isArray(item.shotPlan) ? item.shotPlan.length : 0,
    outline: item.outline ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    stage: stageOf(item),
    stageLabel: STAGE_LABEL[stageOf(item)],
    counts: { segments: segments.length, voiced, imaged, shots: shotsTotal, imageTotal, imageDone },
    totalSecs: segments.reduce((sum, row) => sum + (Number(row.audioSecs) || 0), 0),
    segments: segments.map((row, index) => segmentSummary(row, index)),
    settings: item.settings ?? {},
    samples: item.samples ?? {},
    references: item.references ?? [],
    model: item.model ?? null,
    anchors: item.anchors ?? [],
    cover: item.cover ?? null,
    render: item.render ?? null,
    task: publicTask(item.id),
  }
}

function publicSettings(settings) {
  // 密钥不进这里，界面只知道「有没有配过」
  return { ...settings }
}

/** 数值设置的合法区间：超界直接夹住，别把 2px 宽或 100000px 的画面塞给 ffmpeg。 */
const SETTING_LIMITS = {
  width: [240, 4320],
  height: [240, 4320],
  imageWidth: [512, 2048],
  imageHeight: [512, 2048],
  segmentSeconds: [12, 90],
  trashDays: [1, 365],
  renderWorkers: [0, 16],
  bgmVolume: [0, 1],
  shotMaxSeconds: [0, 20],
  ttsSpeed: [0.5, 2],
}

/** 改这些设置会让已成片作废（画面/声音/字幕装配方式变了）。 */
const RENDER_SETTING_KEYS = new Set(['width', 'height', 'kenBurns', 'motion', 'grade', 'transition', 'intro', 'coverInVideo', 'burnSubtitles', 'shotMode', 'shotMaxSeconds', 'imageWidth', 'imageHeight', 'bgm', 'bgmVolume', 'bgmDuck', 'normalizeAudio'])

function clampNumberSetting(key, value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const range = SETTING_LIMITS[key]
  if (!range) return n
  let out = Math.max(range[0], Math.min(range[1], n))
  // 视频宽高必须是偶数，否则编码器拒绝
  if (key === 'width' || key === 'height') out = Math.round(out / 2) * 2
  return out
}

// ------------------------------------------------------------------ 编排动作

function settingsFor(state) {
  return { ...DEFAULT_SETTINGS, ...state.settings }
}

/** 发布平台按画幅优先：横屏出 YouTube，竖屏才按体裁分流。 */
function platformsFor(item) {
  return platformsForItem(item)
}

/**
 * 项目自己的创作配置优先。同一个库里的书适合的画面风格不一样，
 * 所以风格/音色/画幅/节奏都按项目存，全局设置只当新建时的默认值。
 */
function effectiveSettings(state, item) {
  const merged = {
    ...settingsFor(state),
    ...(item?.settings && typeof item.settings === 'object' ? item.settings : {}),
    // 语言供生图的外观锁默认值使用；不改项目自己的 settings 字段
    language: item?.language === 'en' ? 'en' : 'zh',
  }
  // 风格板默认关：参考图里的几何/色块会被模型当场景元素重复画进分镜。
  // 项目显式打开 styleSheet，或直接给 styleRef 时才挂。
  if (merged.styleSheet !== false && !String(merged.styleRef ?? '').trim()) {
    const file = styleSheetPath(merged.visualStyle)
    if (file && existsSync(file)) merged.styleRef = file
  }
  return merged
}

/**
 * 参考视频只抓得到标题和简介——视频内容模型看不见。
 * 抓不到也不算错，链接本身照样进写稿上下文。
 */
// ------------------------------------------------------------------ 发布

/** 成片信息：时长、大小、画面尺寸。没有成片返回 null。 */
async function videoInfo(store, state, item) {
  if (!item.render?.path) return null
  const file = join(store.itemDir(item.id), item.render.path)
  const info = await stat(file).catch(() => null)
  if (!info) return null
  const settings = effectiveSettings(state, item)
  // 渲染时 probe 失败会把 secs 存成 0；发布检查时补 probe 一次，别让视频检查整体消失
  let secs = Number(item.render.secs) || 0
  if (!secs) secs = Math.max(0, Math.round(await probeDuration(file)))
  return {
    path: item.render.path,
    secs,
    bytes: info.size,
    width: Number(settings.width) || 1080,
    height: Number(settings.height) || 1920,
    at: item.render.at ?? null,
  }
}

/** 把平台规则跑成界面上的检查列表；error 会挡住导出，warn 只提示。 */
export function publishChecks(publish, targets, video, coverExists, { youtubeCoverExists = false, bilibiliCoverExists = false, vertical = null, verticalExists = false, chapters = [], language = 'zh' } = {}) {
  const checks = []
  for (const id of targets) {
    const platform = PLATFORMS[id]
    if (!platform) continue
    for (const check of validateCopy(id, publish.variants?.[id] ?? {}, { chapters, videoSecs: video?.secs, language })) {
      checks.push({ ...check, platform: id, platformLabel: platform.label })
    }
    if (video) {
      // 小红书实际发的是竖版派生片；有竖版就用它的尺寸/时长/大小做检查，不再拿横屏母版报警。
      const checkedVideo = id === 'xiaohongshu' && vertical && verticalExists
        ? {
          ...video,
          width: Number(vertical.width) || video.width,
          height: Number(vertical.height) || video.height,
          secs: Number(vertical.secs) || video.secs,
          bytes: Number(vertical.bytes) || video.bytes,
        }
        : video
      for (const check of validateVideo(id, checkedVideo)) {
        checks.push({ ...check, platform: id, platformLabel: platform.label, label: platform.label + ' · ' + check.label })
      }
    }
  }
  if (targets.includes('xiaohongshu') && video && Number(video.width) > Number(video.height)) {
    checks.push({
      id: 'xiaohongshu-vertical',
      platform: 'xiaohongshu',
      platformLabel: PLATFORMS.xiaohongshu.label,
      label: '小红书 · 竖版视频',
      state: verticalExists ? 'ok' : 'warn',
      detail: verticalExists
        ? vertical.width + '×' + vertical.height + (vertical.secs ? ' · ' + formatDuration(vertical.secs) : '')
        : '还没有 1080×1920 竖版，导出时会自动补',
      fix: verticalExists ? '' : '点「生成竖版视频」',
    })
  }
  if (targets.includes('xiaohongshu')) {
    const cover = publish.cover
    checks.push({
      id: 'cover',
      platform: 'xiaohongshu',
      platformLabel: PLATFORMS.xiaohongshu.label,
      label: '小红书 · 封面',
      state: coverExists ? 'ok' : 'warn',
      detail: coverExists
        ? cover.width + '×' + cover.height
        : cover?.path ? '封面文件不见了，重新生成' : '还没有 3:4 封面',
      fix: coverExists ? '' : '点「生成封面」',
    })
  }
  if (targets.includes('youtube')) {
    const cover = publish.coverYoutube
    checks.push({
      id: 'youtube-cover',
      platform: 'youtube',
      platformLabel: PLATFORMS.youtube.label,
      label: 'YouTube · 缩略图',
      state: youtubeCoverExists ? 'ok' : 'warn',
      detail: youtubeCoverExists
        ? cover.width + '×' + cover.height
        : cover?.path ? '缩略图文件不见了，重新生成' : '还没有 1280×720 缩略图',
      fix: youtubeCoverExists ? '' : '点「生成缩略图」',
    })
  }
  if (targets.includes('bilibili')) {
    const cover = publish.coverBilibili
    checks.push({
      id: 'bilibili-cover',
      platform: 'bilibili',
      platformLabel: PLATFORMS.bilibili.label,
      label: 'B站 · 封面',
      state: bilibiliCoverExists ? 'ok' : 'warn',
      detail: bilibiliCoverExists
        ? cover.width + '×' + cover.height
        : cover?.path ? '封面文件不见了，重新生成' : '还没有 4:3 封面（1200×900）',
      fix: bilibiliCoverExists ? '' : '点「生成封面」',
    })
  }
  return checks
}

const VERTICAL_WIDTH = 1080
const VERTICAL_HEIGHT = 1920

/** 竖版派生片的源：优先渲染时记下的无字幕干净母版，老项目回落到 renders/video.mp4。 */
function verticalSourceRel(item) {
  return String(item.render?.cleanPath ?? '').trim() || 'renders/video.mp4'
}

/**
 * 生成/复用小红书竖版成片（1080×1920）。
 * 母版本来就是竖屏时直接跳过；横屏才做「模糊背景 + 居中 16:9 + 竖版大字幕」。
 * force=false 且源成片没重新渲染时复用旧文件，导出不会每次重编码十分钟。
 */
async function buildVerticalRendition(store, state, item, { force = false, signal } = {}) {
  const settings = effectiveSettings(state, item)
  const width = Number(settings.width) || 0
  const height = Number(settings.height) || 0
  if (width && height && width <= height) return { skipped: true, reason: '母版已经是竖屏' }
  if (!item.render?.path) throw Object.assign(new Error('还没有成片，先合成'), { status: 400 })

  const publish = await store.readPublish(item.id)
  const dirs = await store.ensureItemDirs(item.id)
  const existing = publish.vertical
  const existingAbs = existing?.path ? join(dirs.base, existing.path) : ''
  const existingInfo = existingAbs ? await stat(existingAbs).catch(() => null) : null
  if (!force && existingInfo?.isFile() && existing.sourceRenderAt && existing.sourceRenderAt === item.render.at) {
    return { ...existing, reused: true }
  }

  // 有干净母版才能重新压竖版字幕；否则直接用成片，字幕保持烧在画面里。
  let sourceRel = verticalSourceRel(item)
  let sourceAbs = join(dirs.base, sourceRel)
  let sourceInfo = await stat(sourceAbs).catch(() => null)
  let clean = Boolean(sourceInfo?.isFile())
  // cleanPath 可能是上一次合成留下的：优先比渲染时记下的大小/时间；
  // 老数据没有这两个字段时退回比时长，读不出时长按不安全处理。
  if (clean) {
    const recordedSize = Number(item.render.cleanSize) || 0
    const recordedMtime = Number(item.render.cleanMtimeMs) || 0
    if (recordedSize && sourceInfo.size !== recordedSize) clean = false
    else if (recordedMtime && Math.abs(sourceInfo.mtimeMs - recordedMtime) > 2000) clean = false
    else {
      const cleanSecs = await probeDuration(sourceAbs)
      const finalSecs = Number(item.render.secs) || await probeDuration(join(dirs.base, item.render.path))
      if (!cleanSecs || !finalSecs || Math.abs(cleanSecs - finalSecs) > 0.5) clean = false
    }
  }
  if (!clean) {
    sourceRel = item.render.path
    sourceAbs = join(dirs.base, sourceRel)
    sourceInfo = await stat(sourceAbs).catch(() => null)
    if (!sourceInfo?.isFile()) throw Object.assign(new Error('成片文件不见了，重新合成一次'), { status: 400 })
  }

  const srtRel = String(item.render?.srtPath ?? '').trim()
  const srtAbs = srtRel ? join(dirs.base, srtRel) : ''
  const srtInfo = srtAbs ? await stat(srtAbs).catch(() => null) : null
  let subtitleFile = ''
  if (clean && srtInfo?.isFile()) {
    const cues = parseSrt(await readFile(srtAbs, 'utf8'))
    if (cues.length) {
      subtitleFile = join(dirs.renders, 'video-vertical.ass')
      await writeFile(subtitleFile, buildAssFromCues(cues, {
        width: VERTICAL_WIDTH,
        height: VERTICAL_HEIGHT,
        language: item.language === 'en' ? 'en' : 'zh',
      }), 'utf8')
    }
  }

  const rel = 'renders/video-vertical-1080x1920.mp4'
  const outAbs = join(dirs.base, rel)
  const tmp = outAbs + '.tmp.mp4'
  await rm(tmp, { force: true }).catch(() => {})
  try {
    await renderVerticalRendition(sourceAbs, tmp, {
      subtitleFile,
      width: VERTICAL_WIDTH,
      height: VERTICAL_HEIGHT,
      signal,
    })
    // 干净母版在字幕之后才混 BGM；竖版要自己补一次，否则派生片没有背景音乐。
    if (clean && settings.bgm) {
      const bgmFile = bgmPath(settings.bgm)
      if (bgmFile && (await stat(bgmFile).catch(() => null))?.isFile()) {
        const secs = await probeDuration(tmp)
        const mixed = outAbs + '.bgm.mp4'
        await rm(mixed, { force: true }).catch(() => {})
        await mixBackgroundMusic(tmp, mixed, {
          file: bgmFile,
          volume: settings.bgmVolume,
          duck: settings.bgmDuck !== false,
          duration: secs,
          signal,
        })
        await rename(mixed, tmp)
      }
    }
    // 干净母版还没做响度归一；竖版自己补一次，和主成片保持同一电平。
    if (clean && settings.normalizeAudio !== false) {
      const normalized = outAbs + '.norm.mp4'
      await rm(normalized, { force: true }).catch(() => {})
      try {
        await normalizeLoudness(tmp, normalized, {
          duration: await probeDuration(tmp),
          signal,
        })
        await rename(normalized, tmp)
      } catch (err) {
        await rm(normalized, { force: true }).catch(() => {})
        throw err
      }
    }
    await rename(tmp, outAbs)
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    await rm(outAbs + '.bgm.mp4', { force: true }).catch(() => {})
    await rm(outAbs + '.norm.mp4', { force: true }).catch(() => {})
    throw err
  }

  const info = await stat(outAbs)
  const secs = await probeDuration(outAbs)
  const vertical = {
    path: rel,
    width: VERTICAL_WIDTH,
    height: VERTICAL_HEIGHT,
    secs: secs ? Math.round(secs * 10) / 10 : Number(item.render.secs) || 0,
    bytes: info.size,
    at: new Date().toISOString(),
    sourcePath: sourceRel,
    sourceRenderAt: item.render.at ?? null,
    subtitles: Boolean(subtitleFile),
  }
  await store.mutatePublish(item.id, draft => {
    draft.vertical = vertical
    return null
  })
  return vertical
}

// 同一项目的竖版生成只跑一路：发布页点按钮和导出同时触发时共用同一个 Promise，
// 避免两个 ffmpeg 往同一个临时文件里写。
const verticalJobs = new Map()

export function ensureVerticalRendition(store, state, item, options = {}) {
  const running = verticalJobs.get(item.id)
  if (running) return running
  const job = buildVerticalRendition(store, state, item, options).finally(() => {
    if (verticalJobs.get(item.id) === job) verticalJobs.delete(item.id)
  })
  verticalJobs.set(item.id, job)
  return job
}

/** 给「发布」页的完整视图。导出前先看 blocking 项。 */
/** X 主帖切片的起点候选：按分段音频累计时长给 0:00、每段开头。 */
function clipOptionsFor(item) {
  const rows = []
  let at = 0
  const segments = item?.segments ?? []
  for (let index = 0; index < segments.length && index < 12; index += 1) {
    const seg = segments[index]
    rows.push({ sec: Math.round(at * 10) / 10, label: '开始 ' + formatDuration(at) + ' · 第 ' + (index + 1) + ' 段' })
    at += Math.max(0, Number(seg.audioSecs) || 0)
  }
  return rows.length ? rows : [{ sec: 0, label: '从开头切' }]
}

async function publishView(store, state, itemId) {
  const item = findItem(state, itemId)
  const publish = await store.readPublish(itemId)
  const allowed = platformsFor(item)
  // 平台范围由项目体裁/画幅固定：旧 publish.json 里只有 youtube+bilibili 也要补上小红书。
  const targets = allowed
  const settings = effectiveSettings(state, item)
  const video = await videoInfo(store, state, item)
  const coverPath = publish.cover?.path ? join(store.itemDir(itemId), publish.cover.path) : ''
  const coverExists = coverPath ? Boolean(await stat(coverPath).catch(() => null)) : false
  const youtubeCoverPath = publish.coverYoutube?.path ? join(store.itemDir(itemId), publish.coverYoutube.path) : ''
  const youtubeCoverExists = youtubeCoverPath ? Boolean(await stat(youtubeCoverPath).catch(() => null)) : false
  const bilibiliCoverPath = publish.coverBilibili?.path ? join(store.itemDir(itemId), publish.coverBilibili.path) : ''
  const bilibiliCoverExists = bilibiliCoverPath ? Boolean(await stat(bilibiliCoverPath).catch(() => null)) : false
  const verticalPath = publish.vertical?.path ? join(store.itemDir(itemId), publish.vertical.path) : ''
  // 母版重渲后旧竖版就作废；sourceRenderAt 对不上时按未生成处理。
  const verticalExists = Boolean(
    verticalPath
    && await stat(verticalPath).catch(() => null)
    && (!publish.vertical.sourceRenderAt || publish.vertical.sourceRenderAt === item.render?.at),
  )
  const overlap = settings.transition && settings.transition !== 'none' ? 0.4 : 0
  const offset = (settings.intro === 'title' ? INTRO_SECONDS : 0)
    + (item.cover?.path && settings.coverInVideo !== false ? COVER_SECONDS : 0)
  const youtubeChapters = targets.includes('youtube')
    ? chapterTimeline(item.segments, item.outline, { overlap, offset })
    : []
  // 校验和展示必须用同一个语言口径：英文项目的 AI 披露文案和中文长度差几十字符
  const language = item.language === 'en' ? 'en' : 'zh'
  const checks = publishChecks(publish, targets, video, coverExists, {
    youtubeCoverExists,
    bilibiliCoverExists,
    vertical: publish.vertical,
    verticalExists,
    chapters: youtubeChapters,
    language,
  })
  const blocking = checks.filter(check => check.state === 'error').length
  const counts = {}
  const copyTexts = {}
  for (const id of allowed) {
    const options = id === 'youtube' ? { chapters: youtubeChapters, language } : {}
    counts[id] = countVariant(id, publish.variants?.[id] ?? {}, options)
    copyTexts[id] = composeCopy(id, publish.variants?.[id] ?? {}, options)
  }
  return {
    id: item.id,
    schemaVersion: publish.schemaVersion,
    ruleVersion: RULE_VERSION,
    updatedAt: publish.updatedAt,
    targets,
    platforms: allowed.map(id => {
      const platform = PLATFORMS[id]
      return {
        id,
        label: platform.label,
        summary: platform.summary,
        composeUrl: platform.composeUrl,
        cover: platform.cover ?? null,
        video: platform.video,
        title: platform.title ?? null,
        body: platform.body ?? null,
        description: platform.description ?? null,
        tags: platform.tags ?? null,
        comment: platform.comment ?? null,
        text: platform.text ?? null,
        thread: platform.thread ?? null,
        chapters: platform.chapters ?? null,
      }
    }),
    variants: publish.variants,
    counts,
    copyTexts,
    cover: publish.cover,
    coverYoutube: publish.coverYoutube,
    coverBilibili: publish.coverBilibili,
    vertical: verticalExists ? publish.vertical : null,
    verticalExists,
    clip: publish.clip,
    cards: publish.cards ?? [],
    clipOptions: clipOptionsFor(item),
    coverSources: coverSourceList(item),
    youtubeChapters,
    exports: publish.exports,
    records: publish.records,
    revisions: publish.revisions ?? [],
    checks,
    blocking,
    video,
    canExport: Boolean(video) && targets.length > 0 && blocking === 0,
    renderAt: item.render?.at ?? null,
  }
}


/** 一个题目的分组键：去掉「（上）/（下）」和副标题，让上/下集与长版落到同一页。 */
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

function topicDisplayTitle(item = {}) {
  const raw = String(item.topic || item.title || '').replace(/\s+/g, ' ').trim()
  const stripped = raw
    .replace(/[（(]\s*(?:上|下|中|上集|下集|上篇|下篇|前篇|后篇|part\s*\d+|[ivx]+)\s*[)）]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
  return stripped.split(/[：:｜|]/)[0].trim() || stripped || raw
}

function topicSortRank(item = {}) {
  const title = String(item.title || '')
  if (/[（(]\s*上\s*[)）]|上集|上篇/.test(title)) return 0
  if (/[（(]\s*中\s*[)）]|中集|中篇/.test(title)) return 1
  if (/[（(]\s*下\s*[)）]|下集|下篇/.test(title)) return 2
  const horizontal = Number(item.settings?.width) > Number(item.settings?.height) || item.format === 'long'
  return horizontal ? 9 : 5
}

function topicEditionName(item = {}, video = null) {
  const title = String(item.title || '')
  const mark = title.match(/[（(]\s*(上|下|中)\s*[)）]/)
  if (mark) return mark[1]
  if (Number(video?.width) < Number(video?.height)) return '竖版'
  return item.language === 'en' ? '英文长版' : '中文长版'
}

async function topicEdition(store, item, view, platformId) {
  if (!view || !view.video) return null
  let video = view.video
  if (platformId === 'x') {
    if (!view.clip?.path) return null
    const file = join(store.itemDir(item.id), view.clip.path)
    const info = await stat(file).catch(() => null)
    if (!info?.isFile()) return null
    video = {
      path: view.clip.path,
      secs: Number(view.clip.secs) || 0,
      bytes: info.size,
      width: Number(view.video.width) || 1080,
      height: Number(view.video.height) || 1920,
      at: view.clip.at ?? null,
      start: Number(view.clip.start) || 0,
    }
  } else if (platformId === 'xiaohongshu' && view.verticalExists && view.vertical) {
    video = {
      path: view.vertical.path,
      secs: Number(view.vertical.secs) || 0,
      bytes: Number(view.vertical.bytes) || 0,
      width: Number(view.vertical.width) || 1080,
      height: Number(view.vertical.height) || 1920,
      at: view.vertical.at ?? null,
    }
  }
  const variant = view.variants?.[platformId] ?? {}
  const checks = (view.checks ?? []).filter(check => check.platform === platformId)
  const record = (view.records ?? []).find(row => row.platform === platformId) ?? null
  const exports = Array.isArray(view.exports) ? view.exports : []
  const lastExport = [...exports].reverse().find(row => Array.isArray(row.targets) && row.targets.includes(platformId)) ?? null
  const cover = platformId === 'x' || platformId === 'xiaohongshu'
    ? (view.cover ?? null)
    : platformId === 'youtube'
      ? (view.coverYoutube ?? null)
      : platformId === 'bilibili'
        ? (view.coverBilibili ?? null)
        : null
  const firstPost = Array.isArray(variant.posts) ? String(variant.posts[0] ?? '') : String(variant.text ?? '')
  return {
    itemId: item.id,
    itemTitle: item.title || '',
    edition: topicEditionName(item, view.video),
    platform: platformId,
    video,
    cover: cover?.path ? cover : null,
    copyTitle: platformId === 'x' ? '' : String(variant.title ?? ''),
    copyText: String(view.copyTexts?.[platformId] ?? ''),
    copyBody: platformId === 'x'
      ? String(variant.text ?? '')
      : platformId === 'xiaohongshu'
        ? String(variant.body ?? '')
        : String(variant.description ?? ''),
    counts: view.counts?.[platformId] ?? {},
    checks,
    errors: checks.filter(check => check.state === 'error').length,
    warnings: checks.filter(check => check.state === 'warn').length,
    published: record?.status === 'published',
    record,
    exportAt: lastExport?.at ?? null,
    renderAt: item.render?.at ?? null,
  }
}


/** 故事的项目成员：母版 + 各平台变体，母版可能还没写 storyId，要单独并进来。 */
function storyMembers(state, story = {}) {
  const items = (state.items ?? []).filter(item => !item.deletedAt)
  const master = items.find(item => item.id === story.masterId) ?? null
  const rows = items.filter(item => item.storyId === story.id && item.id !== master?.id)
  return { master, variants: rows }
}

/**
 * 一个平台看哪些项目。
 *
 * B站 = 母版直出，所以母版本身排第一，再接 B站变体；
 * X 不看自己的变体（从来没人给变体打 x 标），切片挂在小红书版本上，跟着小红书走。
 */
function storyPlatformRows(platform, master, variants) {
  const key = platform === 'x' ? 'xiaohongshu' : platform
  const own = variants.filter(item => (item.variantPlatform ?? 'bilibili') === key)
  return platform === 'bilibili' ? [master, ...own].filter(Boolean) : own
}

/**
 * 四个平台的状态：list 和 view 共用这一份判定，别写两份。
 *
 * 判定顺序（顺序即优先级，前端直接显示 label，不用自己拼）：
 *  1. 母版没过审 → 四个平台一律「待派生」，派生按钮一起置灰；
 *  2. B站看母版本身：已发布 >有成片待导出 > 任务在跑 > 未开工；
 *  3. YouTube / 小红书看各自的变体：没有变体「未做」，有活没干完「制作中」，
 *     全有成片才谈发布/集数；
 *  4. X 只看小红书变体的 publish.clip：切过片就是「已切片」。
 *
 * publish.json 只读故事成员（母版 + 变体），不全表扫项目目录。
 */
export async function storyPlatformStates(store, state, story = {}) {
  const gated = () => ({ status: 'gated', label: '待派生', count: 0 })
  if (!story.approvedAt) {
    return { bilibili: gated(), youtube: gated(), xiaohongshu: gated(), x: gated() }
  }

  const { master, variants } = storyMembers(state, story)
  const rowsOf = platform => storyPlatformRows(platform, master, variants)

  // 同一个项目可能同时是几个平台的成员（小红书变体既是小红书也是 X），按 id 去重只读一次
  const publishes = new Map()
  for (const platform of ['bilibili', 'youtube', 'xiaohongshu', 'x']) {
    for (const item of rowsOf(platform)) {
      if (!publishes.has(item.id)) publishes.set(item.id, await store.readPublish(item.id))
    }
  }

  // 任务在跑优先看内存里的任务表；state 里残留的 task 字段也算，两边都认
  const running = item => Boolean(item && (item.task?.running || publicTask(item.id)?.running))
  const rendered = item => Boolean(item?.render?.path)
  const publishedRecord = (items, platform) => {
    for (const item of items) {
      const hit = (publishes.get(item.id)?.records ?? [])
        .find(row => row.platform === platform && row.status === 'published')
      if (hit) return hit
    }
    return null
  }
  // 日期取发布记录 at 的 MM-DD，够界面显示「哪天发的」，不用整个时间戳
  const dateOf = record => (record?.at ? String(record.at).slice(5, 10) : '')
  const stateOf = (status, label, items, record = null) => {
    const out = { status, label, count: items.length }
    const date = dateOf(record)
    if (date) out.date = date
    return out
  }

  const out = {}

  // B站母版直出：只看母版自己的发布记录和成片
  {
    const rows = rowsOf('bilibili')
    const record = publishedRecord([master].filter(Boolean), 'bilibili')
    out.bilibili = record
      ? stateOf('published', '已发布', rows, record)
      : rendered(master)
        ? stateOf('exported', '待导出', rows)
        : running(master)
          ? stateOf('working', '制作中', rows)
          : stateOf('idle', '未开工', rows)
  }

  for (const platform of ['youtube', 'xiaohongshu']) {
    const rows = rowsOf(platform)
    if (!rows.length) {
      out[platform] = stateOf('idle', '未做', rows)
      continue
    }
    // 有活没干完就别谈发布：一个在跑、或有一个还没成片，都算「制作中」
    if (rows.some(running) || !rows.every(rendered)) {
      out[platform] = stateOf('working', '制作中', rows)
      continue
    }
    const record = publishedRecord(rows, platform)
    if (record) {
      out[platform] = stateOf('published', '已发布', rows, record)
      continue
    }
    // 全有成片但没发布：多集的给「N 集」，单集的给「待导出」
    out[platform] = rows.length > 1
      ? stateOf('ready', `${rows.length} 集`, rows)
      : stateOf('exported', '待导出', rows)
  }

  // X：跟着小红书变体走，切过片 / 待切片 / 制作中 / 未做
  {
    const rows = rowsOf('x')
    if (rows.some(item => publishes.get(item.id)?.clip?.path)) out.x = stateOf('exported', '已切片', rows)
    else if (rows.length && rows.every(rendered)) out.x = stateOf('ready', '待切片', rows)
    else if (rows.length) out.x = stateOf('working', '制作中', rows)
    else out.x = stateOf('idle', '未做', rows)
  }

  return out
}

/**
 * 故事页视图：母版卡 + 平台矩阵。
 *
 * 母版卡：横竖两张封面 + 体检条（大纲 / 图 / 锚点 / 稿子）。
 * 平台矩阵：每个平台一格，写清派生方式、规格、文案和当前状态。
 * 空格子也返回（带「母版过审后可直接派生」），这样界面不用自己判断哪些平台缺。
 */
export async function storyView(store, state, storyId) {
  const story = (state.stories ?? []).find(row => row.id === storyId)
  if (!story) throw Object.assign(new Error('找不到这个故事'), { status: 404 })
  const master = findItem(state, story.masterId)
  const checks = runChecks(master, effectiveSettings(state, master))
  const review = masterReviewState(master, { checks })
  const { variants } = storyMembers(state, story)
  const states = await storyPlatformStates(store, state, story)

  // 封面按分镜取，不按 cover 字段：竖版图和横版图是同批出的，第一张有图的就是它
  const shots = (master.segments ?? [])
    .flatMap(seg => (Array.isArray(seg.shots) && seg.shots.length ? seg.shots : [seg]))
  const horizontalCover = shots.find(shot => shot.imagePath)?.imagePath ?? master.cover?.path ?? null
  const verticalCover = shots.find(shot => shot.verticalImagePath)?.verticalImagePath ?? null

  const platforms = {}
  for (const platform of ['bilibili', 'youtube', 'xiaohongshu', 'x']) {
    const rows = storyPlatformRows(platform, master, variants)
    const first = rows[0] ?? null
    // 文案摘录取这一格第一个成片的 publish 文案，截 100 字当预览
    const publish = first ? await store.readPublish(first.id) : null
    const copy = composeCopy(platform, publish?.variants?.[platform] ?? {}, {
      language: first?.language === 'en' ? 'en' : 'zh',
    }).slice(0, 100)
    // 别叫 state：那是本函数的入参，影子变量会让后面的人读岔
    const platformState = states[platform] ?? { status: 'idle', label: '未做', count: 0 }
    platforms[platform] = {
      id: platform,
      // 状态四件套与 list 的 states 同一套规则（同一个函数算的）
      status: platformState.status,
      label: platformState.label,
      count: platformState.count,
      ...(platformState.date ? { date: platformState.date } : {}),
      copy,
      // 派生方式：B站母版直出，英文版本地化重写，竖版按章切断（切出来几集就写几集）
      mode: platform === 'bilibili' ? '母版直出'
        : platform === 'youtube' ? '英文派生'
          : platform === 'xiaohongshu'
            ? (rows.length ? `竖版 · 切断 ${rows.length} 集` : '竖版 · 切断')
            : '60 秒切片',
      specs: rows.map(item => ({
        width: Number(item.settings?.width) || 0,
        height: Number(item.settings?.height) || 0,
        language: item.language === 'en' ? 'en' : 'zh',
      })),
      episodes: rows.map(item => ({
        id: item.id,
        title: item.title ?? '',
        episodeNo: Number(item.episodeNo) || null,
        language: item.language === 'en' ? 'en' : 'zh',
        secs: Math.round(Number(item.totalSecs) || 0),
        hasRender: Boolean(item.render?.path),
        stage: item.stage ?? 'idea',
      })),
    }
  }

  const masterView = itemView(master)
  return {
    id: story.id,
    groupId: story.groupId,
    title: story.title,
    brief: story.brief,
    motif: story.motif,
    approvedAt: story.approvedAt,
    review,
    master: {
      ...masterView,
      horizontalCover,
      verticalCover,
    },
    platforms,
  }
}

/**
 * 题目级发布视图：把同一题目的上/下集和长版聚到一页，平台各自给出版本。
 * 只读聚合，写操作仍走单条 publish/save、publish/export。
 */
export async function publishTopicView(store, state, itemId) {
  const anchor = findItem(state, itemId)
  const key = topicKeyOf(anchor)
  const rows = state.items
    .filter(item => !item.deletedAt && item.render?.path && topicKeyOf(item) === key)
    .sort((a, b) => topicSortRank(a) - topicSortRank(b) || String(a.title).localeCompare(String(b.title), 'zh'))
  const loaded = []
  for (const item of rows) {
    const view = await publishView(store, state, item.id)
    loaded.push({ item, view })
  }
  const items = loaded.map(({ item, view }) => ({
    id: item.id,
    title: item.title || '',
    secs: Number(view.video?.secs) || 0,
    width: Number(view.video?.width) || 0,
    height: Number(view.video?.height) || 0,
    renderAt: item.render?.at ?? null,
    subtitlePath: item.render?.srtPath ?? null,
  }))
  const xRows = loaded.filter(({ view }) => view.targets.includes('x') && view.clip)
  const xhsRows = loaded.filter(({ view }) => view.targets.includes('xiaohongshu'))
  // 一条成片如果有 9:16 竖版就发竖版；长版也可能带竖版（例如 B 站/YouTube 长片另做的小红书版），
  // 不能再按“母版是否竖”筛掉——那会把长版的竖版漏掉。
  const xhsChosen = xhsRows
  const ytRows = loaded.filter(({ view }) => view.targets.includes('youtube'))
  const biliRows = loaded.filter(({ view }) => view.targets.includes('bilibili'))
  const collect = async (rows, platformId) => {
    const out = []
    for (const { item, view } of rows) {
      const edition = await topicEdition(store, item, view, platformId)
      if (edition) out.push(edition)
    }
    return out
  }
  const platforms = {
    x: await collect(xRows, 'x'),
    xiaohongshu: await collect(xhsChosen, 'xiaohongshu'),
    youtube: await collect(ytRows, 'youtube'),
    bilibili: await collect(biliRows, 'bilibili'),
  }
  return {
    key,
    title: topicDisplayTitle(anchor),
    items,
    platforms,
  }
}

/** 参考链接抓取上限：网页正文用不到这么多，防止被超大响应拖住。 */
const REFERENCE_MAX_BYTES = 1_500_000
const REFERENCE_MAX_REDIRECTS = 3

/**
 * 本机 / 内网 / 链路本地 / 云元数据地址判断。参考链接是用户手填的，
 * 服务端直接去抓就等于把宿主所在网络暴露给页面，必须先挡掉。
 */
export function isPrivateAddress(host) {
  const raw = String(host ?? '').trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '')
  if (!raw) return true
  if (raw === 'localhost' || raw.endsWith('.localhost') || raw.endsWith('.local')) return true
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(raw)
  if (v4) {
    const parts = v4.slice(1).map(Number)
    if (parts.some(n => n > 255)) return true
    const [a, b, c] = parts
    if (a === 0 || a === 10 || a === 127) return true
    if (a === 169 && b === 254) return true // 链路本地，含云厂商元数据 169.254.169.254
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true // 保留网段与文档网段
    if (a === 192 && b === 168) return true
    if (a === 100 && b >= 64 && b <= 127) return true // 运营商级 NAT
    if (a === 198 && (b === 18 || b === 19)) return true // 基准测试网段
    if (a === 198 && b === 51 && c === 100) return true // 文档网段
    if (a === 203 && b === 0 && c === 113) return true // 文档网段
    if (a >= 224) return true // 组播、保留地址与广播
    return false
  }
  if (raw.includes(':')) {
    if (raw === '::1' || raw === '::') return true
    const mapped = /^::ffff:(?:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/.exec(raw)
    if (mapped) {
      if (mapped[1]) return isPrivateAddress(mapped[1])
      const high = Number.parseInt(mapped[2], 16)
      const low = Number.parseInt(mapped[3], 16)
      return isPrivateAddress([high >> 8, high & 255, low >> 8, low & 255].join('.'))
    }
    const groups = ipv6Groups(raw)
    if (!groups) return true
    const first = groups[0]
    // IPv4-compatible IPv6（::a.b.c.d）和 NAT64 都把 IPv4 放在最后两组。
    const embeddedV4 = () => isPrivateAddress([
      groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255,
    ].join('.'))
    if (groups.slice(0, 6).every(group => group === 0)) return embeddedV4()
    if (first === 0x64 && groups[1] === 0xff9b) return true
    if ((first & 0xfe00) === 0xfc00) return true // ULA
    if ((first & 0xffc0) === 0xfe80) return true // 链路本地
    if ((first & 0xffc0) === 0xfec0) return true // 已废弃的 site-local
    if ((first & 0xff00) === 0xff00) return true // 组播
    if (first === 0x2002) return true // 6to4 可嵌入任意 IPv4，包含私网
    if (first === 0x2001 && groups[1] === 0) return true // Teredo
    if (first === 0x2001 && groups[1] === 0x0db8) return true // 文档网段
    return false
  }
  return false
}

/** 把合法 IPv6 拆成 8 个 16 位分组；非 IP 或畸形地址返回 null。 */
function ipv6Groups(raw) {
  let text = String(raw ?? '').split('%')[0]
  if (!text || isIP(text) !== 6) return null
  if (text.includes('.')) {
    const at = text.lastIndexOf(':')
    if (at < 0) return null
    const v4 = text.slice(at + 1).split('.').map(Number)
    if (v4.length !== 4 || v4.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return null
    text = text.slice(0, at) + ':' + ((v4[0] << 8) | v4[1]).toString(16) + ':' + ((v4[2] << 8) | v4[3]).toString(16)
  }
  const halves = text.split('::')
  if (halves.length > 2) return null
  const left = halves[0] ? halves[0].split(':') : []
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const missing = 8 - left.length - right.length
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null
  const parts = [...left, ...Array(missing).fill('0'), ...right]
  if (parts.length !== 8 || parts.some(part => !/^[0-9a-f]{1,4}$/.test(part))) return null
  return parts.map(part => Number.parseInt(part, 16))
}

/**
 * 只允许抓公网 http(s)。域名必须先解析，所有解析结果都必须是公网地址；
 * 返回 pinned 地址，真正发起请求时使用它，避免 DNS rebinding 在校验后换地址。
 */
async function allowedReferenceUrl(raw, lookup = dnsLookup) {
  let parsed
  try {
    parsed = new URL(String(raw ?? '').trim())
  } catch {
    return { ok: false, error: '链接格式不对' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { ok: false, error: '不是 http 链接' }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '')
  if (isPrivateAddress(hostname)) return { ok: false, error: '不支持抓取本机或内网地址' }
  let pinned
  if (isIP(hostname)) {
    pinned = { address: hostname, family: isIP(hostname) }
  } else {
    let resolved
    try {
      resolved = await lookup(hostname, { all: true, verbatim: true })
    } catch {
      return { ok: false, error: '链接域名解析失败' }
    }
    const rows = (Array.isArray(resolved) ? resolved : [resolved]).filter(row => row?.address)
    if (!rows.length) return { ok: false, error: '链接域名解析失败' }
    // 一个域名同时解析到公网和私网时也拒绝，避免轮询或 Happy Eyeballs 选中内网。
    if (rows.some(row => isPrivateAddress(row.address))) {
      return { ok: false, error: '不支持抓取本机或内网地址' }
    }
    pinned = { address: rows[0].address, family: Number(rows[0].family) || isIP(rows[0].address) }
  }
  return { ok: true, url: parsed.toString(), pinned }
}

/**
 * 向已经校验并固定的 IP 发请求。Node 的 fetch 无法固定 lookup，
 * 这里用 http/https request 的 lookup 回调把 TCP 目标锁死。
 */
/**
 * 用固定 IP 直连目标，绕开二次 DNS 解析。
 *
 * 注意：Node 24 开着 NODE_USE_ENV_PROXY 时 http.request 也会走系统代理，此时 lookup
 * 不再生效——请求由代理去解析域名，这里钉的 IP 等于没用。本机要抓 YouTube 就必须带代理，
 * 所以这个场景不禁止，只降级为「校验过域名解析结果再发」；真正的强隔离需要走无代理的
 * 独立进程。详见 allowedReferenceUrl 的调用方。
 */
export function requestPinnedReference(target, pinned, { signal, limit }) {
  const parsed = target instanceof URL ? target : new URL(target)
  return new Promise((resolve, reject) => {
    const transport = parsed.protocol === 'https:' ? httpsRequest : httpRequest
    const hostname = parsed.hostname.replace(/^\[|\]$/g, '')
    const req = transport({
      protocol: parsed.protocol,
      hostname,
      port: parsed.port || undefined,
      path: `${parsed.pathname}${parsed.search}`,
      method: 'GET',
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; dsh-sound-picture-desk/0.1)',
        accept: 'text/html',
      },
      servername: parsed.protocol === 'https:' ? hostname : undefined,
      lookup: (_host, options, callback) => {
        // Node 20 的 happy-eyeballs 会以 all:true 调 lookup；此时必须回数组。
        if (options?.all) callback(null, [{ address: pinned.address, family: pinned.family }])
        else callback(null, pinned.address, pinned.family)
      },
      signal,
    }, response => {
      const status = Number(response.statusCode) || 0
      const headers = response.headers ?? {}
      if (status >= 300 && status < 400) {
        response.destroy()
        resolve({ status, headers, text: '' })
        return
      }
      const declared = Number(headers['content-length'] || 0)
      if (declared > limit) {
        response.destroy()
        reject(new Error('网页响应太大'))
        return
      }
      const chunks = []
      let size = 0
      response.on('data', chunk => {
        const buffer = Buffer.from(chunk)
        const room = limit - size
        if (room > 0) chunks.push(buffer.subarray(0, room))
        size += buffer.length
        if (size >= limit) {
          response.destroy()
          resolve({ status, headers, text: Buffer.concat(chunks).toString('utf8') })
        }
      })
      response.on('end', () => resolve({ status, headers, text: Buffer.concat(chunks).toString('utf8') }))
      response.on('error', reject)
    })
    req.on('error', reject)
    req.end()
  })
}

export async function inspectReference(url, deps = {}) {
  const clean = String(url ?? '').trim()
  const lookup = deps.lookup ?? dnsLookup
  const request = deps.request ?? requestPinnedReference
  const start = await allowedReferenceUrl(clean, lookup)
  if (!start.ok) return { url: clean, title: '', error: start.error }
  try {
    const signal = AbortSignal.timeout(8000)
    let check = start
    let response = null
    // 跳转一律手动跟：'follow' 会绕过内网校验，第二跳就能跳进 127.0.0.1
    for (let hop = 0; hop <= REFERENCE_MAX_REDIRECTS; hop += 1) {
      response = await request(check.url, check.pinned, { signal, limit: REFERENCE_MAX_BYTES })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.location
        if (!location) throw new Error('跳转地址缺失')
        if (hop === REFERENCE_MAX_REDIRECTS) throw new Error('跳转次数太多')
        check = await allowedReferenceUrl(new URL(location, check.url).toString(), lookup)
        if (!check.ok) throw new Error(check.error)
        response = null
        continue
      }
      break
    }
    if (!response) throw new Error('跳转次数太多')
    const html = String(response.text ?? '').slice(0, 400_000)
    const pick = pattern => {
      const match = pattern.exec(html)
      return match ? match[1].replace(/\s+/g, ' ').trim().slice(0, 120) : ''
    }
    const title = pick(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)
      || pick(/<title[^>]*>([^<]+)/i)
    const desc = pick(/<meta[^>]+(?:property|name)=["'](?:og:)?description["'][^>]+content=["']([^"']+)/i)
    return { url: clean, title, desc, error: null }
  } catch (err) {
    return { url: clean, title: '', error: err?.message ?? '打不开' }
  }
}

async function createItem(store, body) {
  const topic = String(body.topic ?? '').trim()
  if (!topic) throw Object.assign(new Error('先写一个题材或书名'), { status: 400 })
  const rawText = String(body.rawText ?? '').trim().slice(0, 200_000)
  const initial = await store.read()
  const seriesId = String(body.seriesId ?? '').trim()
  const series = seriesId
    ? (initial.series ?? []).find(row => row.id === seriesId)
    : null
  if (seriesId && !series) {
    throw Object.assign(new Error('找不到这个系列'), { status: 404 })
  }
  const format = (body.format ?? series?.format) === 'long' ? 'long' : 'short'
  const language = (body.language ?? series?.language) === 'en' ? 'en' : 'zh'
  const targetMinutes = Math.max(1, Math.min(30, Number(body.targetMinutes ?? series?.targetMinutes ?? 5) || 5))
  const provider = initial.settings?.ttsProvider === 'minimax' ? 'minimax' : 'mimo'
  const defaultVoice = provider === 'minimax'
    ? (language === 'en' ? 'English_expressive_narrator' : 'presenter_male')
    : DEFAULT_SETTINGS.voice
  // 体裁：长解说走「先大纲再扩写」，段长按章走，不按短视频的 20 秒
  // 结构只在创建时定：生成大纲后只读，避免「换了结构但旧大纲还在」
  const structure = format === 'long' ? structureOf(body.structure ?? series?.structure).id : ''
  // 节奏跟着项目走：一段多少秒决定画面多久换一次，不该只有一个全局值
  const requestedSegSeconds = body.segmentSeconds ?? series?.segmentSeconds
  const segSeconds = format === 'long'
    ? Math.max(60, Math.min(90, Number(requestedSegSeconds) || 90))
    : Math.max(12, Math.min(90, Number(requestedSegSeconds) || DEFAULT_SETTINGS.segmentSeconds))
  const item = {
    id: newId('bk'),
    title: topic.slice(0, 60),
    topic,
    language,
    ...(seriesId ? { seriesId } : {}),
    settings: (() => {
      const width = Math.max(240, Math.min(4320, Math.round((Number(body.width ?? series?.width) || 1080) / 2) * 2))
      const height = Math.max(240, Math.min(4320, Math.round((Number(body.height ?? series?.height) || 1920) / 2) * 2))
      const requestedStyle = body.visualStyle ?? series?.visualStyle
      const style = VISUAL_STYLES[requestedStyle] ? requestedStyle : DEFAULT_SETTINGS.visualStyle
      return {
        segmentSeconds: segSeconds,
        format,
        voice: defaultVoice,
        ...(format === 'long' ? { structure } : {}),
        // 长解说一句一镜是硬约束：两百多张图对两百多句，画面才跟得上旁白
        shotMode: format === 'long' ? 'sentence' : (body.shotMode === 'segment' ? 'segment' : 'sentence'),
        // 长解说默认把超过 4.5 秒的单镜切成多个重新起幅的视觉片段
        shotMaxSeconds: format === 'long' ? 4.5 : 0,
        width,
        height,
        visualStyle: style,
        character: String(body.character ?? '').slice(0, 600),
        appearance: String(body.appearance ?? '').slice(0, 300),
        // 长解说的第一帧留给冷开场；短视频仍用标题卡开场
        intro: format === 'long' ? 'none' : 'title',
        imageWidth: height >= width ? 1152 : 2048,
        imageHeight: height >= width ? 2048 : 1152,
      }
    })(),
    rawText,
    angle: '',
    format,
    targetMinutes,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    segments: [],
    render: null,
    log: [{ at: new Date().toISOString(), text: `立项：${topic}` }],
  }
  const { state } = await store.mutate(draft => {
    // 重名检查必须和写入在同一把锁里；否则两个并发请求都能通过锁外检查。
    const dup = draft.items.find(row => !row.deletedAt && String(row.topic ?? '').trim() === topic)
    if (dup) {
      throw Object.assign(
        new Error(`已经有一个「${dup.title}」了。想接着做就回主页点它；确实要建新的，把题目改一个字（比如加个副标题）`),
        { status: 409 },
      )
    }
    if (seriesId) {
      const target = (draft.series ?? []).find(row => row.id === seriesId)
      if (!target) throw Object.assign(new Error('找不到这个系列'), { status: 404 })
      const maxEpisode = draft.items
        .filter(row => !row.deletedAt && row.seriesId === seriesId)
        .reduce((max, row) => Math.max(max, Number(row.episodeNo) || 0), 0)
      item.episodeNo = maxEpisode + 1
      target.updatedAt = new Date().toISOString()
    }
    draft.items.unshift(item)
    // 顺手把这题记进选题池，免得以后想起某条片却找不到当初的题
    draft.ideas = Array.isArray(draft.ideas) ? draft.ideas : []
    if (!draft.ideas.some(row => row.title === item.title)) {
      draft.ideas.unshift({
        id: newId('idea'),
        title: item.title,
        angle: '',
        kind: 'history',
        status: 'used',
        source: 'workbench',
        at: new Date().toISOString(),
        usedBy: item.id,
      })
    }
    return item.id
  })
  try {
    await store.ensureItemDirs(item.id)
  } catch (err) {
    // 状态已经落盘但目录建失败时回滚这一项，避免留下打不开的项目。
    await store.mutate(draft => {
      draft.items = draft.items.filter(row => row.id !== item.id)
      draft.ideas = (draft.ideas ?? []).filter(row => row.usedBy !== item.id)
      return null
    }).catch(() => {})
    await rm(store.itemDir(item.id), { recursive: true, force: true }).catch(() => {})
    throw err
  }
  return { id: item.id, state }
}

/** 换稿后旧图不再被引用；先落盘再清图，失败只记日志，不把成功写稿判成失败。 */
async function resetImages(store, itemId) {
  const dirs = await store.ensureItemDirs(itemId)
  await rm(dirs.images, { recursive: true, force: true })
    .then(() => mkdir(dirs.images, { recursive: true }))
    .catch(err => {
      console.warn(`[sound-picture-desk] 清理旧分镜图失败：${String(err?.message ?? err).slice(0, 160)}`)
    })
}

/** 写稿：整篇稿子重写，旧的图/音全部作废（它们对不上新文字了）。 */
async function startScript(ctx, store, secrets, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  return startTask(itemId, 'script', 1, async ({ report, signal }) => {
    // 长解说先出大纲再逐章扩写；短视频一次写完。两条路返回同一个 segments 结构，
    // 后面的配音/一句一镜/装配不用分叉。
    const isLong = item.format === 'long' || item.settings?.format === 'long'
    report(0, isLong ? '正在搭长解说的大纲…' : '正在写稿…', 1)
    // 长解说已有大纲时只扩写，保留用户改过的骨架；没有才走「大纲 + 扩写」一次完成
    const writer = isLong
      ? (item.outline?.chapters?.length
        ? (innerCtx, opts) => expandOutline(innerCtx, item.outline, opts)
        : writeLongScript)
      : writeScript
    const result = await writer(ctx, {
      topic: item.topic,
      rawText: item.rawText,
      settings: { ...settings, targetMinutes: item.targetMinutes },
      signal,
      route: item.model ?? null,
      references: item.references ?? [],
      language: item.language === 'en' ? 'en' : 'zh',
      // 长解说扩写后按章预算补问一次，避免模型只写半章
      lengthGate: isLong,
      // 推理型模型会先想很久，把「在思考」和「在写作」分开报，用户才知道没卡住
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在写正文（已 ${text} 字，思考 ${reasoning} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字），还没开始落笔`, 1)
      },
    })
    // 先把新稿原子落盘，成功后再清旧图：反过来做的话落盘失败时旧图已经被删，
    // 数据就真的没了。旧图换稿后不再被引用，清掉腾位置给同名新图。
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.title = result.title
      target.angle = result.angle
      target.segments = result.segments
      // 大纲是长解说的骨架，留着给界面显示章节、也方便后面单章重写
      target.outline = result.outline ?? target.outline ?? null
      target.render = null
      target.updatedAt = new Date().toISOString()
      target.log.push({
        at: new Date().toISOString(),
        text: isLong
          ? `写稿：长解说 ${result.outline?.chapters?.length ?? 0} 章 / ${result.segments.length} 段`
          : `写稿：${result.segments.length} 段`,
      })
      return result.segments.length
    })
    await resetImages(store, itemId)
    report(1, '稿件写好了')
    return { segments: result.segments.length, title: result.title }
  })
}

/** 只生成大纲：不动现有 segments，方便用户先改骨架再扩写。 */
async function startOutline(ctx, store, itemId, regenerate) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const isLong = item.format === 'long' || item.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说需要先搭大纲'), { status: 400 })
  if (item.outline?.chapters?.length && !regenerate) {
    throw Object.assign(new Error('已经有大纲了；要重出请点「重新生成大纲」'), { status: 409 })
  }
  const settings = effectiveSettings(state, item)
  // 大纲要遵守系列设定：brief 决定「讲到哪一年」，motif 决定贯穿意象。
  const series = item.seriesId ? (state.series ?? []).find(s => s.id === item.seriesId) : null
  return startTask(itemId, 'outline', 1, async ({ report, signal }) => {
    report(0, '正在搭大纲…', 1)
    const { outline } = await generateOutline(ctx, {
      topic: item.topic,
      rawText: item.rawText,
      settings: { ...settings, targetMinutes: item.targetMinutes },
      signal,
      route: item.model ?? null,
      references: item.references ?? [],
      language: item.language === 'en' ? 'en' : 'zh',
      seriesBrief: series?.brief ?? '',
      seriesMotif: series?.motif ?? '',
      now: new Date().toISOString().slice(0, 10),
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在写大纲（已 ${text} 字，思考 ${reasoning} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字）`, 1)
      },
    })
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.outline = outline
      target.updatedAt = new Date().toISOString()
      target.log.push({
        at: new Date().toISOString(),
        text: `大纲：${outline.chapters.length} 章${outline.coldOpen ? ' + 冷开场' : ''} · ${structureOf(outline.structure).label}`,
      })
      return null
    })
    report(1, '大纲写好了')
    return { chapters: outline.chapters.length }
  }, { timeoutMs: 20 * 60 * 1000 })
}

/** 按已有大纲扩写；replace=false 时拒绝覆盖现有稿子。 */
async function startExpand(ctx, store, itemId, replace) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const isLong = item.format === 'long' || item.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说走大纲扩写'), { status: 400 })
  if (!item.outline?.chapters?.length) throw Object.assign(new Error('还没有大纲，先生成大纲'), { status: 400 })
  if (item.segments?.length && !replace) {
    throw Object.assign(new Error('扩写会替换现有稿子、配音和图片；确认后重试'), { status: 409 })
  }
  const settings = effectiveSettings(state, item)
  return startTask(itemId, 'script', 1, async ({ report, signal }) => {
    report(0, '正在按大纲扩写…', 1)
    const result = await expandOutline(ctx, item.outline, {
      topic: item.topic,
      settings: { ...settings, targetMinutes: item.targetMinutes },
      signal,
      route: item.model ?? null,
      language: item.language === 'en' ? 'en' : 'zh',
      lengthGate: true,
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在写正文（已 ${text} 字，思考 ${reasoning} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字），还没开始落笔`, 1)
      },
    })
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.title = result.title || target.title
      target.angle = result.angle || target.angle
      target.segments = result.segments
      target.outline = result.outline
      target.render = null
      target.updatedAt = new Date().toISOString()
      target.log.push({
        at: new Date().toISOString(),
        text: `扩写：${result.outline.chapters.length} 章${result.outline.coldOpen ? ' + 冷开场' : ''} / ${result.segments.length} 段`,
      })
      return result.segments.length
    })
    await resetImages(store, itemId)
    report(1, '稿件写好了')
    return { segments: result.segments.length }
  })
}

/**
 * 给已经写好的长解说补冷开场：只新增片头这一小段，不动正片稿子、配音和图片。
 * 写完旁白后顺手按句切镜；配音和出图交给现有「一键出片」补缺。
 */
async function startColdOpen(ctx, store, itemId, seed = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const isLong = item.format === 'long' || item.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说需要冷开场'), { status: 400 })
  if (!item.outline?.chapters?.length) throw Object.assign(new Error('还没有大纲，先生成大纲'), { status: 400 })
  const language = item.language === 'en' ? 'en' : 'zh'
  const seedBeats = Array.isArray(seed?.beats)
    ? seed.beats.map(row => String(row ?? '').trim()).filter(Boolean).slice(0, 4)
    : []
  const seedCold = seedBeats.length
    ? {
      title: String(seed?.title ?? item.outline?.coldOpen?.title ?? (language === 'en' ? 'Cold Open' : '冷开场')).trim().slice(0, 40),
      seconds: Math.max(20, Math.min(30, Math.round(Number(seed?.seconds) || 25))),
      beats: seedBeats,
    }
    : null
  const title = String(seedCold?.title ?? item.outline?.coldOpen?.title ?? '').trim()
  if (title && (item.segments ?? []).some(seg => String(seg.chapter ?? '').trim() === title)) {
    throw Object.assign(new Error('这个项目已经有冷开场段落了'), { status: 409 })
  }
  return startTask(itemId, 'cold-open', 1, async ({ report, signal }) => {
    report(0, '正在写冷开场…', 1)
    const outline = seedCold ? { ...item.outline, coldOpen: seedCold } : item.outline
    const result = await writeColdOpenSegment(ctx, outline, {
      topic: item.topic,
      signal,
      route: item.model ?? null,
      language,
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在写冷开场（已 ${text} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字）`, 1)
      },
    })
    const seg = {
      id: newId('seg'),
      idx: 0,
      // 冷开场用独立文件名，不占用正片第一章的 s001-*；音频同理，避免覆盖第一章旁白
      imagePrefix: 'cold',
      audioPrefix: 'cold',
      text: result.text,
      chapter: result.chapter.title,
      imagePrompt: result.image || '',
      imagePath: null,
      imageAt: null,
      imageSize: null,
      audioPath: null,
      audioSecs: 0,
      shots: [],
      error: null,
    }
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      // 同名冷开场先清掉，避免重复点按钮插两段
      const rest = (target.segments ?? []).filter(row => String(row.chapter ?? '').trim() !== seg.chapter)
      target.segments = [seg, ...rest].map((row, index) => ({ ...row, idx: index }))
      target.outline = { ...(target.outline ?? {}), coldOpen: result.chapter }
      target.render = null
      target.updatedAt = new Date().toISOString()
      target.log.push({
        at: new Date().toISOString(),
        text: `冷开场：${result.chapter.title} · ${result.chapter.seconds} 秒`,
      })
      return null
    })
    report(0.5, '正在给冷开场按句切镜…', 1)
    await planSentenceShots(ctx, store, itemId, {
      onlyIds: [seg.id],
      force: true,
      signal,
      report: (done, message) => report(0.5, message, 1),
    })
    report(1, '冷开场写好了，去配音和出图')
    return { segment: seg.id }
  })
}

/** 冷开场在派生计划里用 -1 标记，避免把正片章节整体往后挪。 */
export function outlineChapterFor(outline, chapterIdx) {
  if (chapterIdx === -1 && outline?.coldOpen) return outline.coldOpen
  return outline?.chapters?.[chapterIdx] ?? { title: '', beats: [] }
}

/** 把源项目的 segments[].shots[] 摊平成有序分镜计划。 */
export function flattenShotPlan(source) {
  const outline = source.outline
  const sourceSegments = source.segments ?? []
  // 老项目的 segments 可能没写 chapter（一拍一镜重打包时丢过），不能一律落回第 1 章：
  // 先按章节名精确匹配，再按旁白文本和 beats 的重叠推断，最后按段位置兜底。
  const inferred = inferChapterIndexes(sourceSegments, outline)
  const rows = []
  sourceSegments.forEach((seg, segIndex) => {
    const chapterIdx = inferred[segIndex] ?? 0
    const chapter = String(seg.chapter ?? '').trim()
      || (chapterIdx === -1
        ? String(outline?.coldOpen?.title ?? '')
        : String(outline?.chapters?.[chapterIdx]?.title ?? ''))
    const shots = Array.isArray(seg.shots) && seg.shots.length
      ? seg.shots
      : (seg.imagePath ? [{ imagePath: seg.imagePath, prompt: seg.imagePrompt ?? seg.text ?? '', imageAt: seg.imageAt, imageSize: seg.imageSize }] : [])
    for (const shot of shots) {
      if (!shot.imagePath) continue
      rows.push({
        idx: rows.length,
        imagePath: shot.imagePath,
        desc: String(shot.prompt ?? shot.desc ?? '').slice(0, 300),
        imageAt: shot.imageAt ?? null,
        imageSize: shot.imageSize ?? null,
        chapter,
        chapterIdx,
      })
    }
  })
  const counts = new Map()
  for (const row of rows) counts.set(row.chapterIdx, (counts.get(row.chapterIdx) ?? 0) + 1)
  for (const row of rows) {
    const seconds = Number(outlineChapterFor(source.outline, row.chapterIdx)?.seconds) || 90
    const count = counts.get(row.chapterIdx) || 1
    row.targetSeconds = Math.max(3, Math.min(8, Math.round(seconds / count)))
  }
  return rows
}

/** 创建兄弟项目、复制图片、摊平分镜，再启动大纲翻译任务。 */
async function startDerive(ctx, store, sourceId, targetLanguage) {
  const state = await store.read()
  const source = findItem(state, sourceId)
  const sourceLanguage = source.language === 'en' ? 'en' : 'zh'
  const target = targetLanguage === 'en' ? 'en' : 'zh'
  const isLong = source.format === 'long' || source.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说可以派生'), { status: 400 })
  if (source.derivedMode) throw Object.assign(new Error('派生项目不能再派生'), { status: 400 })
  if (!source.outline?.chapters?.length) throw Object.assign(new Error('先生成大纲再派生'), { status: 400 })
  if (target === sourceLanguage) throw Object.assign(new Error('目标语言和源项目相同'), { status: 400 })
  assertNotBusy(sourceId)
  // 章节名改过/大纲重生成过时，segments[].chapter 会和 outline 对不上；
  // flattenShotPlan 的标题匹配会把它们静默并到第 1 章，这里直接拦下要求重新扩写。
  const chapterTitles = new Set((source.outline?.chapters ?? []).map(row => String(row.title ?? '')))
  const coldTitle = String(source.outline?.coldOpen?.title ?? '').trim()
  const unmatched = (source.segments ?? []).filter(seg => {
    const title = String(seg.chapter ?? '')
    return title && title !== coldTitle && !chapterTitles.has(title)
  })
  if (unmatched.length) {
    throw Object.assign(new Error('大纲和已有稿子的章节对不上（改过章节名或重新生成过大纲）；请先按大纲重新扩写再派生'), { status: 409 })
  }
  const plan = flattenShotPlan(source)
  if (!plan.length) throw Object.assign(new Error('源项目还没有分镜'), { status: 400 })
  if (plan.some(row => !row.imagePath)) throw Object.assign(new Error('先把所有分镜图出完再派生'), { status: 400 })

  const now = new Date().toISOString()
  const provider = state.settings?.ttsProvider === 'minimax' ? 'minimax' : 'mimo'
  const derivedSettings = { ...(source.settings ?? {}), format: 'long', shotMode: 'sentence', intro: 'none' }
  if (target === 'en') {
    derivedSettings.voice = provider === 'minimax'
      ? 'English_expressive_narrator'
      : (source.settings?.voice || 'mimo_default')
  } else {
    derivedSettings.voice = provider === 'minimax' ? 'presenter_male' : '白桦'
  }
  const item = {
    id: newId('bk'),
    title: `${source.title} · ${target === 'en' ? 'EN' : '中文'}`,
    topic: source.topic,
    language: target,
    settings: derivedSettings,
    rawText: source.rawText,
    angle: source.angle ?? '',
    format: 'long',
    targetMinutes: source.targetMinutes ?? 18,
    createdAt: now,
    updatedAt: now,
    segments: [],
    // 目标语言大纲要等翻译任务成功后再写；先用 null，翻译失败/被停止时不能拿源语言大纲冒充
    outline: null,
    shotPlan: plan,
    derivedFrom: source.id,
    derivedMode: 'sharedShots',
    render: null,
    references: source.references ?? [],
    model: source.model ?? null,
    log: [{ at: now, text: `从《${source.title}》派生：${target === 'en' ? '英文版' : '中文版'}` }],
  }
  await store.mutate(draft => {
    draft.items.unshift(item)
    return null
  })
  try {
    const sourceDirs = await store.ensureItemDirs(sourceId)
    const targetDirs = await store.ensureItemDirs(item.id)
    for (const row of plan) {
      const rel = String(row.imagePath).replace(/^images\//, '')
      await copyFile(join(sourceDirs.images, rel), join(targetDirs.images, rel))
    }
  } catch (err) {
    await store.mutate(draft => {
      draft.items = draft.items.filter(row => row.id !== item.id)
      return null
    }).catch(() => {})
    await rm(store.itemDir(item.id), { recursive: true, force: true }).catch(() => {})
    throw new Error(`复制分镜图失败：${err?.message ?? err}`)
  }

  const task = startTask(item.id, 'derive', 1, async ({ report, signal }) => {
    report(0, '正在翻译大纲…', 1)
    const call = await callModel(ctx, {
      system: buildTranslateSystem(target),
      user: buildTranslatePrompt({ outline: source.outline }),
      maxTokens: 6000,
      signal,
      route: item.model ?? null,
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在翻译大纲（已 ${text} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字）`, 1)
      },
    })
    const outline = normalizeTranslatedOutline(extractJson(call.text), source.outline, target)
    await store.mutate(draft => {
      const targetItem = findItem(draft, item.id)
      targetItem.outline = outline
      targetItem.title = outline.title || targetItem.title
      targetItem.updatedAt = new Date().toISOString()
      targetItem.log.push({ at: new Date().toISOString(), text: `大纲翻译：${outline.chapters.length} 章` })
      return null
    })
    report(1, '大纲翻译好了')
    return { chapters: outline.chapters.length }
  })
  return { id: item.id, task }
}


/**
 * 竖版派生：从母版切出小红书 / X 版本。
 *
 * 复用：母版的竖版图（9:16，同批出齐）、事实、人物锚点、章节顺序。
 * 重做：段边界（竖版 20 秒一段，长解说一章 90 秒）、每集冷开场。
 *
 * 切集规则：按大纲章节切，每集冷开场 + 若干章。
 * 一章太长（> 上限）就自己成集；太短的相邻章合并到一集。
 */
export function planVerticalEpisodes(master, { maxMinutes = 6 } = {}) {
  const chapters = Array.isArray(master?.outline?.chapters) ? master.outline.chapters : []
  if (!chapters.length) return []
  const limit = Math.max(1, Number(maxMinutes) || 6) * 60
  const groups = []
  let current = []
  let currentSecs = 0
  for (const chapter of chapters) {
    const secs = Math.max(20, Number(chapter.seconds) || 90)
    // 单章就超上限：自己成集，不和别章混
    if (secs > limit) {
      if (current.length) { groups.push(current); current = []; currentSecs = 0 }
      groups.push([chapter])
      continue
    }
    if (currentSecs + secs > limit && current.length) {
      groups.push(current)
      current = []
      currentSecs = 0
    }
    current.push(chapter)
    currentSecs += secs
  }
  if (current.length) groups.push(current)
  return groups.map((group, index) => ({
    index,
    chapters: group.map(row => String(row.title ?? '').trim()).filter(Boolean),
    seconds: group.reduce((sum, row) => sum + Math.max(20, Number(row.seconds) || 90), 0),
    title: group.map(row => String(row.title ?? '').trim()).filter(Boolean).join(' / '),
  }))
}

/**
 * 竖版派生项目：新建一个 9:16 项目，抄母版的段与图（用竖版图），按集分组。
 * 稿子文字沿用母版（事实只有一份），但段边界按竖版节奏重切。
 */
async function startVerticalDerive(ctx, store, masterId, { maxMinutes = 6 } = {}) {
  const state = await store.read()
  const master = findItem(state, masterId)
  const story = (state.stories ?? []).find(row => row.masterId === masterId)
  if (!story) throw Object.assign(new Error('这个项目不是故事母版'), { status: 400 })
  if (!story.approvedAt) throw Object.assign(new Error('母版还没过审，先审一遍再派生'), { status: 409 })
  if (master.derivedFrom) throw Object.assign(new Error('派生项目不能再派生'), { status: 400 })

  const episodes = planVerticalEpisodes(master, { maxMinutes })
  if (!episodes.length) throw Object.assign(new Error('母版还没有大纲，无法按章切集'), { status: 400 })

  const now = new Date().toISOString()
  const created = []
  for (const episode of episodes) {
    const item = {
      id: newId('bk'),
      title: `${master.title} · ${episode.title || `第 ${episode.index + 1} 集`}`,
      topic: master.topic,
      language: master.language === 'en' ? 'en' : 'zh',
      storyId: story.id,
      variantPlatform: 'xiaohongshu',
      derivedFrom: master.id,
      settings: {
        ...(master.settings ?? {}),
        format: 'short',
        width: 1080,
        height: 1920,
        imageWidth: 1152,
        imageHeight: 2048,
        // 竖版短片：段短、句一镜、片尾不加订阅卡
        segmentSeconds: 20,
        shotMode: 'sentence',
        shotMaxSeconds: 0,
        intro: 'title',
        endCard: false,
      },
      rawText: master.rawText ?? '',
      angle: master.angle ?? '',
      format: 'short',
      targetMinutes: Math.max(1, Math.round(episode.seconds / 60)),
      createdAt: now,
      updatedAt: now,
      segments: [],
      render: null,
      log: [{ at: now, text: `从《${master.title}》派生竖版第 ${episode.index + 1} 集` }],
    }
    await store.mutate(draft => { draft.items.unshift(item); return null })
    created.push({ item, episode })
  }

  // 抄母版的段与竖版图：稿子文字沿用母版，段按竖版节奏重切
  const masterDirs = await store.ensureItemDirs(masterId)
  for (const { item, episode } of created) {
    const dirs = await store.ensureItemDirs(item.id)
    const segments = []
    for (const seg of master.segments ?? []) {
      const chapter = String(seg.chapter ?? '').trim()
      if (chapter && !episode.chapters.includes(chapter)) continue
      const shots = (Array.isArray(seg.shots) && seg.shots.length ? seg.shots : []).filter(shot => shot.verticalImagePath)
      if (!shots.length) continue
      // 竖版一个 TTS 段吃 4 镜左右（长解说的段是整章，竖版节奏要密）
      for (let i = 0; i < shots.length; i += 4) {
        const group = shots.slice(i, i + 4)
        const text = group.map(shot => String(shot.text ?? '').trim()).filter(Boolean).join('')
        if (!text) continue
        const row = {
          id: newId('seg'),
          idx: segments.length,
          text,
          chapter,
          audioPath: null,
          audioSecs: 0,
          shots: group.map((shot, index) => ({
            id: shot.id ?? newId('sh'),
            idx: index,
            text: String(shot.text ?? '').trim(),
            prompt: shot.prompt ?? '',
            // 竖版图直接从母版目录复制过来
            imagePath: shot.verticalImagePath,
            imageAt: shot.verticalImageAt ?? null,
            imageSize: shot.verticalImageSize ?? null,
          })),
        }
        segments.push(row)
        // 把母版的竖版图复制进新项目目录
        for (const shot of group) {
          const rel = String(shot.verticalImagePath).replace(/^images\//, '')
          if (!rel) continue
          await copyFile(join(masterDirs.images, rel), join(dirs.images, rel)).catch(() => {})
        }
      }
    }
    await store.mutate(draft => {
      const target = findItem(draft, item.id)
      target.segments = segments
      target.outline = null
      target.updatedAt = new Date().toISOString()
      return null
    })
  }
  return created.map(row => row.item)
}

/** 按共用分镜逐镜写目标语言旁白；每 4 镜打一个 TTS 段。 */
async function startDeriveWrite(ctx, store, itemId, replace) {
  const state = await store.read()
  const item = findItem(state, itemId)
  if (item.derivedMode !== 'sharedShots') throw Object.assign(new Error('这个项目不是派生项目'), { status: 400 })
  if (!Array.isArray(item.shotPlan) || !item.shotPlan.length) throw Object.assign(new Error('共用分镜是空的'), { status: 400 })
  if (!item.outline?.chapters?.length) throw Object.assign(new Error('目标语言大纲还没准备好'), { status: 400 })
  if (item.segments?.length && !replace) {
    throw Object.assign(new Error('重新写稿会替换现有目标语言稿；确认后重试'), { status: 409 })
  }
  const language = item.language === 'en' ? 'en' : 'zh'
  return startTask(itemId, 'script', 1, async ({ report, signal }) => {
    const plan = item.shotPlan.map(row => ({ ...row }))
    const byChapter = new Map()
    for (const row of plan) {
      const idx = Number.isInteger(row.chapterIdx) ? row.chapterIdx : 0
      if (!byChapter.has(idx)) byChapter.set(idx, [])
      byChapter.get(idx).push(row)
    }
    const segments = []
    let tail = ''
    let done = 0
    const total = plan.length
    for (const [chapterIdx, shots] of [...byChapter.entries()].sort((a, b) => a[0] - b[0])) {
      const chapter = outlineChapterFor(item.outline, chapterIdx)
      for (let i = 0; i < shots.length; i += 12) {
        if (signal.aborted) throw new Error('已停止')
        const batch = shots.slice(i, i + 12)
        report(done, `正在写第 ${chapterIdx + 1} 章（${done}/${total} 镜）`, total)
        const call = await callModel(ctx, {
          system: buildShotWriteSystem(language),
          user: buildShotWritePrompt({ chapter, shots: batch, previousTail: tail, language }),
          maxTokens: Math.min(6000, 800 + batch.length * 160),
          signal,
          route: item.model ?? null,
          onProgress: ({ text }) => {
            if (text > 0) report(done, `正在写正文（已 ${text} 字）`, total)
          },
        })
        const lines = normalizeShotLines(extractJson(call.text), batch)
        batch.forEach((shot, index) => { shot.text = lines[index] })
        done += batch.length
        report(done, `已写 ${done}/${total} 镜`, total)
      }
      segments.push(...groupShotsIntoSegments({ shots, chapter: chapter.title, language }))
      tail = segments[segments.length - 1]?.text?.slice(-80) ?? ''
    }
    if (!segments.length) throw new Error('没有写出任何分段')
    segments.forEach((seg, index) => { seg.idx = index })
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.segments = segments
      target.shotPlan = plan
      target.title = target.outline?.title || target.title
      target.render = null
      target.updatedAt = new Date().toISOString()
      target.log.push({ at: new Date().toISOString(), text: `按镜写稿：${plan.length} 镜 / ${segments.length} 段` })
      return segments.length
    })
    report(1, '按镜稿写好了')
    return { segments: segments.length }
  })
}

/** 配音核心：可被单独调用，也可被「配音并合成」复用。 */
async function runVoiceBody(store, secrets, itemId, onlyIds, report, signal) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  // 启动时记下每段文字：合成期间用户可能改稿，改过的段音频不能用
  const snapshot = new Map(item.segments.map(row => [row.id, row.text]))
  const targets = item.segments.filter(row => !onlyIds?.length || onlyIds.includes(row.id))
  const pending = onlyIds?.length ? targets : targets.filter(row => !row.audioPath)
  if (!targets.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  const dirs = await store.ensureItemDirs(itemId)
  const key = secrets.ttsKey
  if (!key) throw Object.assign(new Error('还没有配置音频密钥，去设置里填一次'), { status: 400 })

  let done = 0
  let failed = 0
  let cursor = 0
  let firstError = null
  // 长解说几十段，串行合成要等好几分钟；2–3 路足够，再多容易被 TTS 通道限流
  const workers = Math.max(1, Math.min(3, pending.length))
  const inner = new AbortController()
  const onOuterAbort = () => inner.abort()
  if (signal.aborted) inner.abort()
  else signal.addEventListener('abort', onOuterAbort, { once: true })

  const runOne = async () => {
    for (;;) {
      if (inner.signal.aborted) throw new Error('已停止')
      const index = cursor
      cursor += 1
      if (index >= pending.length) return
      const row = pending[index]
      report(done, `第 ${index + 1}/${pending.length} 段配音「${settings.voice}」`)
      try {
        const buffer = await withTransientRetry(() => synthesize({
          endpoint: settings.ttsEndpoint,
          model: settings.ttsModel,
          key,
          voice: settings.voice,
          text: row.text,
          signal: inner.signal,
          language: item.language === 'en' ? 'en' : 'zh',
          provider: settings.ttsProvider,
          groupId: settings.ttsGroupId,
          speed: settings.ttsSpeed,
        }), { signal: inner.signal })
        const name = audioNameFor(row)
        const file = join(dirs.audio, name)
        await writeFile(file, buffer)
        const secs = await probeDuration(file)
        if (!secs) throw new Error(`第 ${row.idx + 1} 段音频读不出时长，可能合成损坏`)
        await store.mutate(draft => {
          const target = findItem(draft, itemId)
          const seg = target.segments.find(s2 => s2.id === row.id)
          if (!seg) return null
          // 合成期间文字被改过：这段音频对新文字是错位的，丢弃并标出来，别覆盖用户改动
          if (seg.text !== snapshot.get(row.id)) {
            seg.error = '文字已改，音频作废'
            target.updatedAt = new Date().toISOString()
            return null
          }
          seg.audioPath = `audio/${name}`
          seg.audioSecs = Math.round(secs * 100) / 100
          seg.error = null
          target.updatedAt = new Date().toISOString()
          return null
        })
        done += 1
        report(done, `已完成 ${done}/${pending.length} 段`)
      } catch (err) {
        if (signal.aborted || inner.signal.aborted) throw err
        if (!firstError) firstError = err
        failed += 1
        const message = String(err?.message ?? err).slice(0, 120)
        await store.mutate(draft => {
          const seg = findItem(draft, itemId)?.segments.find(one => one.id === row.id)
          if (seg) seg.error = `配音失败：${message}`
          return null
        }).catch(() => {})
        report(done, `${failed} 段失败，继续合成剩下的`, pending.length)
      }
    }
  }
  try {
    await Promise.allSettled(Array.from({ length: workers }, runOne))
  } finally {
    signal.removeEventListener('abort', onOuterAbort)
  }
  if (signal.aborted) throw new Error('已停止')
  if (pending.length) {
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.render = null
      target.log.push({ at: new Date().toISOString(), text: `配音：${pending.length} 段 · ${settings.voice}` })
      return null
    })
  }
  if (failed) {
    throw new Error(`有 ${failed} 段配音失败（${String(firstError?.message ?? firstError).slice(0, 100)}）；再点一次会只补没配好的段`)
  }
  return { done, total: pending.length }
}

export async function startVoice(store, secrets, itemId, onlyIds) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const targets = item.segments.filter(row => (!onlyIds?.length || onlyIds.includes(row.id)))
  if (!targets.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  // 进度分母只算真正要合成的段：已配好的段不会重跑，不算进去
  const pending = onlyIds?.length ? targets.length : targets.filter(row => !row.audioPath).length
  return startTask(itemId, 'tts', pending, async ({ report, signal }) =>
    runVoiceBody(store, secrets, itemId, onlyIds, report, signal), { timeoutMs: 60 * 60 * 1000 })
}

/**
 * 默认并行路数。每个镜头的滤镜是 CPU 密集的，ffmpeg 自己还会开几个线程，
 * 所以一路按 4 个逻辑核算比较稳；再夹在 2–8 之间，避免把小机器拖死或在大机器上排队。
 */
function autoRenderWorkers() {
  const cores = cpus()?.length || 4
  return Math.max(1, Math.min(8, Math.floor(cores / 4) || 1))
}

/** ffmpeg filter 参数里的路径要转义，否则冒号和反斜杠会拆坏参数。 */
function escapeFilterPath(path) {
  // drawtext 的 textfile/fontfile 与 subtitles 走同一套 filtergraph 解析：
  // 冒号两个反斜杠、单引号三个，, ; [ ] 也要转义，否则 DSH_HOME 含这些字符就渲染失败。
  return String(path)
    .replace(/\\/g, '/')
    .replace(/:/g, '\\\\:')
    .replace(/'/g, "\\\\\\'")
    .replace(/([,;\[\]])/g, '\\$1')
}

/** 封面标题用的字体：和字幕同一套，保证中文不缺字。 */
const COVER_FONT = process.env.PICTURE_DESK_FONT || process.env.STORY_DESK_FONT || '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'

/** 片头标题卡时长，渲染和字幕时间轴共用同一个值。 */
const INTRO_SECONDS = 3

/** 片头副标题：angle 取第一个短句，宁可短也不要在半句上切断（「…靠一场」这种）。 */
function introSubtitle(angle, max = 26) {
  const text = String(angle ?? '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  const first = text.split(/[，。；！？,;!?]/)[0].trim() || text
  return first.length > max ? `${first.slice(0, max - 1)}…` : first
}
/** 封面作为成片第一帧的时长，发布章节时间轴也要算进去。 */
const COVER_SECONDS = 2.5

/** 片尾卡时长。只加在长解说/横屏后面，竖屏短片不加。 */
const END_CARD_SECONDS = 4

/** 片尾卡的 CTA 文案：一句话，说清下一步做什么，不喊口号。 */
function endCardCta(language) {
  return language === 'en'
    ? 'Subscribe — the next one starts from scratch.'
    : '订阅一下，下一集从零开始讲。'
}

/** 背景音乐目录：用户把 mp3/m4a/wav/ogg/flac 丢进来，项目里按文件名选。 */
const BGM_EXT = new Set(['.mp3', '.m4a', '.wav', '.ogg', '.flac'])

function bgmDir() {
  return join(dshHome(), 'sound-picture-desk', 'assets', 'bgm')
}

/** 风格板目录：按画风各一张，所有项目共用。 */
function styleSheetPath(styleId) {
  return styleSheetFile(dshHome(), styleId)
}

/** 给界面/生图用的风格板状态：只 stat 文件，不读图。 */
async function listStyleSheets() {
  const rows = {}
  for (const styleId of styleSheetStyles()) {
    const file = styleSheetPath(styleId)
    const info = file ? await stat(file).catch(() => null) : null
    rows[styleId] = info?.isFile() ? { exists: true, at: info.mtimeMs } : { exists: false }
  }
  return rows
}

/** 列出可选的 BGM 文件；目录不存在就返回空数组，不报错。 */
async function listBgmFiles() {
  try {
    // 顺手把目录建出来，用户打开「素材库」就能看到该往哪放
    await mkdir(bgmDir(), { recursive: true })
    const names = await readdir(bgmDir())
    const rows = []
    for (const name of names) {
      if (!BGM_EXT.has(extname(name).toLowerCase())) continue
      const info = await stat(join(bgmDir(), name)).catch(() => null)
      if (info?.isFile()) rows.push({ name, size: info.size })
    }
    return rows.sort((a, b) => a.name.localeCompare(b.name))
  } catch {
    return []
  }
}

/** 只接受目录内的裸文件名：挡住 ../ 和绝对路径。 */
function bgmPath(name) {
  const clean = String(name ?? '').trim()
  if (!clean || clean !== basename(clean)) return ''
  // 只认音频扩展名：素材目录里的 json/txt 不该能通过 /bgm/ 读出去
  if (!BGM_EXT.has(extname(clean).toLowerCase())) return ''
  return join(bgmDir(), clean)
}

/** 回收站保留天数，取设置里的值，默认 7。 */
function trashDays(state) {
  const n = Number(state.settings?.trashDays)
  return Number.isFinite(n) && n >= 1 && n <= 365 ? n : 7
}

/** 清理超过保留期的回收站项目。启动时和每次读状态时都跑一次。 */
export async function purgeExpiredTrash(store) {
  const state = await store.read()
  const days = trashDays(state)
  const cutoff = Date.now() - days * 86400_000
  const expired = (state.items ?? []).filter(item =>
    item.deletedAt && Date.parse(item.deletedAt) < cutoff)
  if (!expired.length) return 0
  // 快照只用来缩小范围；锁内再复核 deletedAt 与任务占用，避免和“还原 / 出图”并发时误删
  const { result: removed } = await store.mutate(draft => {
    const ids = new Set(expired.map(item => item.id))
    const hit = draft.items.filter(row => ids.has(row.id) && row.deletedAt && !taskBusy(row.id))
    const gone = new Set(hit.map(row => row.id))
    draft.items = draft.items.filter(row => !gone.has(row.id))
    return hit.map(row => row.id)
  })
  for (const id of removed) {
    await rm(store.itemDir(id), { recursive: true, force: true }).catch(() => {})
  }
  return removed.length
}

/**
 * 生成风格板：固定一张无人物空场景，按当前画风存到 assets/style-sheets/<style>.png。
 * 固定 seed 是为了同一画风重跑时风格板可复现；不满意可以再点一次换一张。
 */
async function startStyleSheet(ctx, store, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const style = settings.visualStyle
  const prompt = buildStyleSheetPrompt(style)
  if (!prompt) throw Object.assign(new Error('这个画风不需要风格板（只有插画风格支持）'), { status: 400 })
  const secrets = await store.readSecrets()
  return startTask(itemId, 'style-sheet', 1, async ({ report, signal }) => {
    report(0, `正在生成${styleLabel(style)}风格板…`)
    const raw = await generateImage({ ...settings, character: '', styleRef: '' }, secrets, {
      content: prompt,
      width: 2048,
      height: 1152,
      seed: 202,
      references: [],
      signal,
    })
    const file = styleSheetPath(style)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, raw)
    report(1, '风格板已生成')
    return { style, path: file }
  })
}

/**
 * H3 封面底图：走独立的封面通道（coverImageEndpoint/Model/Key），生成 1280×720
 * 底图后用现有封面排版压标题，写回 publish.coverYoutube。和分镜生图完全分开，
 * 改封面通道不会影响正文画面。
 */
async function startCoverBackground(store, itemId, options = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = settingsFor(state)
  const secrets = await store.readSecrets()
  const endpoint = String(options.endpoint ?? settings.coverImageEndpoint ?? '').trim()
  const model = String(options.model ?? settings.coverImageModel ?? '').trim()
  const key = String(secrets.coverImageKey ?? '').trim()
  if (!endpoint || !model) throw Object.assign(new Error('封面通道还没有地址或模型'), { status: 400 })
  if (!key) throw Object.assign(new Error('封面通道还没有密钥：设置 →「封面底图」填一次 MiniMax key'), { status: 400 })
  const language = item.language === 'en' ? 'en' : 'zh'
  const prompt = String(options.prompt ?? '').trim()
    || buildCoverBackgroundPrompt({ title: item.title, topic: item.topic, angle: item.angle, language })
  const dirs = await store.ensureItemDirs(itemId)
  return startTask(itemId, 'publish-cover-ai', 2, async ({ report, signal }) => {
    report(0, '正在生成 H3 封面底图…')
    const raw = await generateImage(
      { ...settings, imageEndpoint: endpoint, imageModel: model, character: '', styleRef: '' },
      { imageKey: key },
      { content: prompt, width: 1280, height: 720, references: [], signal },
    )
    const norm = await normalizeImageBuffer(raw, dirs, 1280, 720, signal)
    await mkdir(join(dirs.base, 'covers'), { recursive: true })
    const stamp = Date.now()
    const bgRel = `covers/ai-bg-${stamp}.png`
    await writeFile(join(dirs.base, bgRel), norm.buffer)

    report(1, '正在排版封面…')
    const publish = await store.readPublish(itemId)
    const existing = publish.coverYoutube ?? {}
    const derived = deriveCoverCopy({
      title: item.title,
      angle: item.angle,
      language,
      hook: item.outline?.coldOpen?.title ?? '',
    })
    const copy = {
      headline: String(options.headline ?? existing.headline ?? existing.title ?? derived.headline ?? '').trim(),
      subline: String(options.subline ?? existing.subline ?? derived.subline ?? '').trim(),
      badge: String(options.badge ?? existing.badge ?? derived.badge ?? '').trim(),
    }
    const style = ['right', 'left', 'top'].includes(options.style) ? options.style : (existing.style || 'right')
    const outRel = `covers/youtube-ai-${stamp}.png`
    await renderYouTubeCover({
      source: join(dirs.base, bgRel),
      output: join(dirs.base, outRel),
      workDir: dirs.work,
      copy,
      style,
      width: 1280,
      height: 720,
      signal,
    })
    await store.mutatePublish(itemId, draft => {
      draft.coverYoutube = {
        path: outRel,
        title: copy.headline,
        headline: copy.headline,
        subline: copy.subline,
        badge: copy.badge,
        style,
        width: 1280,
        height: 720,
        at: new Date().toISOString(),
        sourceRef: bgRel,
        layout: 'bottom',
        fontScale: 1,
        textSource: 'manual',
      }
      return null
    })
    report(2, 'H3 封面已更新')
    return { path: outRel }
  })
}

/**
 * 候选图：同一段一次出 count 张（不同 seed），存到 candidates/ 让用户挑。
 * 实测下来单张命中率大概四分之一，一张定稿等于把废片率直接写进成片。
 */
async function startImageCandidates(store, secrets, itemId, segId, count = 4) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const seg = (item.segments ?? []).find(row => row.id === segId)
  if (!seg) throw Object.assign(new Error('找不到这一段'), { status: 404 })
  const dirs = await store.ensureItemDirs(itemId)
  const candDir = join(dirs.base, 'candidates')
  await mkdir(candDir, { recursive: true })
  const width = Number(settings.imageWidth) || 1152
  const height = Number(settings.imageHeight) || 2048
  if (settings.shotMode === 'sentence' && !String(seg.imagePrompt ?? '').trim()) {
    throw Object.assign(new Error('一句一镜的候选图需要先指定一句的提示词，不能用旁白原文'), { status: 400 })
  }
  const baseContent = seg.imagePrompt || seg.text.slice(0, 400)
  const compact = STRUCTURED_SENTENCE_PROMPT.test(baseContent)
  const content = withAnchorHint(baseContent, anchorHint(item, baseContent, { compact }), { compact })
  const refs = referenceImages(item, baseContent, dirs, settings)
  const total = Math.max(1, Math.min(8, Number(count) || 4))

  return startTask(itemId, 'image-candidates', total, async ({ report, signal }) => {
    const files = []
    // 用随机基数错开 seed，避免每次都是同一组
    const baseSeed = Math.floor(Math.random() * 900_000) + 1000
    for (let i = 0; i < total; i += 1) {
      if (signal.aborted) throw new Error('已停止')
      report(i, `候选 ${i + 1}/${total}`)
      const raw = await generateImage(settings, secrets, {
        content, width, height, seed: baseSeed + i * 7919, references: refs, signal,
      })
      const norm = await normalizeImageBuffer(raw, dirs, width, height, signal)
      const name = `${seg.id}-${baseSeed + i * 7919}.png`
      await writeFile(join(candDir, name), norm.buffer)
      files.push({ seed: baseSeed + i * 7919, path: `candidates/${name}` })
    }
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      const row = target.segments.find(one => one.id === segId)
      if (row) row.candidates = files
      return null
    })
    return { segId, files }
  })
}

/**
 * 把已完成的分句提示词写回项目。
 * - onlyComplete: true 用于批间落盘，只写整段都拿到提示词的段，没齐的留给下一次；
 * - onlyComplete: false 用于最终收尾，缺句用旁白兜底。
 * 返回写入的段数，调用方据此决定要不要起一次 store.mutate。
 */
export function applySentenceShotRows(target, rows, collected, { onlyComplete = false } = {}) {
  let written = 0
  for (const row of rows) {
    const seg = target.segments.find(one => one.id === row.seg.id)
    if (!seg) continue
    const prompts = collected.get(seg.id) ?? []
    // 批间落盘不写半成品：否则下一次会把它当成已切好，永远补不上缺句。
    if (onlyComplete && missingSentenceIndexes(prompts, row.sentences.length).length) continue
    const old = new Map((seg.shots ?? []).map(shot => [shot.text, shot]))
    const base = String(seg.imagePrompt || seg.text || '').trim()
    // 漏句兜底借同段相邻镜的骨架/环境/光，避免整段退回没有景别的旁白原句
    const fallbackContext = prompts
      .map(text => parseSentencePrompt(text))
      .find(fields => fields.frame || fields.environment || fields.light) ?? {}
    seg.shots = row.sentences.map((sentence, index) => {
      const modelPrompt = String(prompts[index] || '').trim()
      const prev = old.get(sentence)
      let prompt = ''
      let promptSource = 'model'
      let needsRepair = false
      let imagePath = null
      let imageAt = null
      let imageSize = null
      if (!modelPrompt) {
        // 模型没给这一句：优先复用上一版通过硬质检的提示词和它的图，别让一次失败的重切毁掉好数据。
        const prevOk = prev && sentencePromptRepairIssues(prev.prompt, sentence).length === 0
        if (prevOk) {
          prompt = prev.prompt
          promptSource = prev.promptSource ?? 'model'
          needsRepair = false
          imagePath = prev.imagePath ?? null
          imageAt = prev.imageAt ?? null
          imageSize = prev.imageSize ?? null
        } else {
          // 没有可复用的好提示词：写可见的兜底，但标记 needsRepair，出图前会被闸门拦住。
          prompt = fallbackSentencePrompt(sentence, base, fallbackContext)
          promptSource = 'fallback'
          needsRepair = true
          imagePath = prev?.imagePath ?? null
          imageAt = prev?.imageAt ?? null
          imageSize = prev?.imageSize ?? null
        }
      } else {
        prompt = modelPrompt
        promptSource = 'model'
        needsRepair = sentencePromptRepairIssues(prompt, sentence).length > 0
        const keep = prev && prev.prompt === prompt && prev.imagePath
        imagePath = keep ? prev.imagePath : null
        imageAt = keep ? prev.imageAt ?? null : null
        imageSize = keep ? prev.imageSize ?? null : null
      }
      return {
        id: prev?.id ?? newId('shot'),
        idx: index,
        text: sentence,
        prompt,
        promptSource,
        needsRepair,
        imagePath,
        imageAt,
        imageSize,
        error: null,
      }
    })
    // 段上那张旧图不再代表第一句，清掉，避免封面/计数拿错
    const first = seg.shots.find(shot => shot.imagePath)
    seg.imagePath = first?.imagePath ?? null
    seg.imageAt = first?.imageAt ?? null
    seg.imageSize = first?.imageSize ?? null
    seg.imageLocked = false
    written += 1
  }
  if (written) {
    target.render = null
    target.updatedAt = new Date().toISOString()
  }
  return written
}

/** 账号/额度/鉴权类错误是致命的：继续跑只会把剩余句子写成旁白兜底。 */
function fatalModelMessage(err) {
  const status = Number(err?.status ?? err?.failure?.status)
  if ([401, 402, 403].includes(status)) return '模型鉴权或额度错误'
  const text = [err?.message, err?.code, err?.failure?.code, err?.failure?.message]
    .filter(Boolean).join(' ')
  if (/insufficient balance|insufficient quota|quota exceeded|billing|余额不足|额度不足|鉴权失败|invalid api key|permission denied|unauthorized|forbidden/i.test(text)) {
    return '模型鉴权或额度错误'
  }
  return ''
}

/**
 * 一句一镜：把每段旁白按句切开，给每句写一条画面提示词。
 * 只切不画，结果写进 seg.shots；旁白不重配，时间轴在合成时从段音频推断。
 */
async function planSentenceShots(ctx, store, itemId, { onlyIds, force = false, signal, report = () => {}, offset = 0 } = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  // 构图按实际出图尺寸走，4:3 / 1:1 / 21:9 不再被写成 16:9；没烧字幕就不要求下部留白
  const aspect = aspectPhrase(settings.imageWidth, settings.imageHeight)
  const burnSubtitles = settings.burnSubtitles === true
  // 角色锁也在这里交给分镜师，但只要求主角在场时保持一致，不在场不要硬塞
  const sentenceSystem = buildSentenceShotSystem({
    aspect,
    burnSubtitles,
    // 风格决定用镜头语言还是插画语言：扁平/白板照抄 50mm、明暗比会画成半写实
    style: settings.visualStyle,
    character: settings.character,
    appearance: settings.appearance,
    // 生图模型没有记忆：把定稿人物交给分镜师，每条提示词都重新写一遍外貌速写
    anchors: item.anchors,
  })
  const only = new Set(Array.isArray(onlyIds) ? onlyIds : [])
  const requested = []
  // 语言决定「拍」的上限：中文按字、英文按词；字幕换行宽度也跟着它走
  const lang = item.language === 'en' ? 'en' : 'zh'
  for (const seg of item.segments ?? []) {
    if (only.size && !only.has(seg.id)) continue
    // 一句一镜的「句」= 4–5 秒能讲完的一拍；只按句号切会让一张图硬扛六秒
    const sentences = splitBeats(seg.text, { language: lang })
    if (!sentences.length) continue
    // 已经按同样拍法切过：保留（图还在，不用重画）；force 时强制重切
    const oldShots = Array.isArray(seg.shots) ? seg.shots : []
    const joined = oldShots.map(shot => shot.text).join('')
    const sameCut = oldShots.length === sentences.length && joined === sentences.join('')
    if (!force && sameCut) continue
    requested.push({ seg, sentences })
  }
  if (!requested.length) return { segments: 0, shots: 0 }

  const collected = new Map()
  const BATCH = 4
  const batches = []
  for (let i = 0; i < requested.length; i += BATCH) batches.push(requested.slice(i, i + BATCH))
  let done = 0
  // 模型一次只看得到一批；把上一批最后两镜带过去，跨批才不会重复同一个构图
  let previousContext = ''

  const logProblem = async text => {
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.log.push({ at: new Date().toISOString(), text })
      return null
    }).catch(() => {})
  }

  // 一次模型调用；失败返回错误而不是抛出，方便补问时继续处理其他段
  const askBatch = async batch => {
    const sentenceCount = batch.reduce((sum, row) => sum + row.sentences.length, 0)
    const { text, stopped } = await callModel(ctx, {
      system: sentenceSystem,
      user: buildSentenceBatchPrompt(
        batch.map(row => ({ text: row.seg.text, sentences: row.sentences })),
        { previous: previousContext },
      ),
      // 结构化字段比原来的单段描述费 token：按每句 420 留预算，避免输出被截断
      maxTokens: 2400 + sentenceCount * 420,
      signal,
      route: item.model ?? null,
      reasoningPreference: 'structured',
    })
    let parsed
    try {
      parsed = extractJson(text)
    } catch (err) {
      // 解析失败时不要把证据丢掉：finish（stop/length）、长度和头尾片段是定位截断/坏引用的关键
      const compact = String(text ?? '').replace(/\s+/g, ' ').trim()
      const head = compact.slice(0, 200)
      const tail = compact.length > 200 ? compact.slice(-200) : ''
      const detail = [
        `finish=${stopped ?? 'unknown'}`,
        `输出 ${String(text ?? '').length} 字`,
        head && `头：${head}`,
        tail && `尾：${tail}`,
      ].filter(Boolean).join('；')
      throw new Error(`${err.message}（${detail}）`)
    }
    const got = normalizeSentencePrompts(parsed, batch.map(row => ({ sentences: row.sentences })), {
      aspect,
      burnSubtitles,
    })
    for (const [index, prompts] of got) {
      const segId = batch[index].seg.id
      collected.set(segId, mergeSentencePrompts(collected.get(segId), prompts))
    }
  }

  const runBatch = async batch => {
    try {
      await askBatch(batch)
      return null
    } catch (err) {
      if (signal?.aborted) throw err
      const fatal = fatalModelMessage(err)
      if (fatal) {
        await logProblem(`按句切分中止：${fatal}（${String(err?.message ?? err).slice(0, 200)}）`)
        const friendly = new Error(`${fatal}：${String(err?.message ?? err).slice(0, 200)}。已完成的批次已保存；充值或换模型后点「补切缺提示词」继续`)
        friendly.code = err?.code
        friendly.status = err?.status
        throw friendly
      }
      return err
    }
  }

  const hasAnyPrompt = row => (collected.get(row.seg.id) ?? []).some(text => String(text ?? '').trim())
  // 上一批最后两镜的摘要，跨批注入；只带 Frame/Subject 两行，控制 token
  const lastPromptContext = batch => {
    for (let i = batch.length - 1; i >= 0; i -= 1) {
      const prompts = (collected.get(batch[i].seg.id) ?? []).filter(Boolean)
      if (prompts.length) return prompts.slice(-2).join('\n').slice(0, 400)
    }
    return ''
  }
  // 每批完成就落盘：任务超时/被停止时，已切好的段不会跟着一起丢。
  const saveBatch = async batch => {
    const { result: saved } = await store.mutate(draft => {
      const target = findItem(draft, itemId)
      return applySentenceShotRows(target, batch, collected, { onlyComplete: true })
    })
    if (saved) report(offset + done, `已保存 ${saved} 段`)
    return saved
  }

  // 模型坏了（持续不给 JSON）时别把每一批都重试一遍：连续三批没有可用结果就收手，
  // 否则 40 段能空转十几分钟，用户只会看到进度条不动。
  let consecutiveEmpty = 0
  let modelUnfit = false
  for (const batch of batches) {
    if (signal?.aborted) throw new Error('已停止')
    report(offset + done, `正在按句切分 ${done + 1}-${Math.min(requested.length, done + batch.length)} 段`)
    const err = await runBatch(batch)
    if (err) await logProblem(`按句切分失败：${String(err?.message ?? err).slice(0, 600)}`)
    previousContext = lastPromptContext(batch) || previousContext
    await saveBatch(batch)
    consecutiveEmpty = batch.some(hasAnyPrompt) ? 0 : consecutiveEmpty + 1
    done += batch.length
    report(offset + done, `已切 ${done}/${requested.length} 段`)
    if (consecutiveEmpty >= 3) {
      modelUnfit = true
      await logProblem(`模型连续 ${consecutiveEmpty} 批没有返回可用提示词，已停止切句，剩余段落用旁白兜底`)
      break
    }
  }

  // 模型偶尔会漏段/漏句：只重问缺的那几段，别让旁白原文直接顶上去
  const missingRows = requested.filter(row =>
    missingSentenceIndexes(collected.get(row.seg.id), row.sentences.length).length)
  if (missingRows.length && !modelUnfit) {
    report(offset + done, `正在补 ${missingRows.length} 段的提示词…`)
    const RETRY_BATCH = 2
    let retryStall = 0
    for (let i = 0; i < missingRows.length; i += RETRY_BATCH) {
      if (signal?.aborted) throw new Error('已停止')
      const batch = missingRows.slice(i, i + RETRY_BATCH)
      const before = batch.reduce((sum, row) =>
        sum + missingSentenceIndexes(collected.get(row.seg.id), row.sentences.length).length, 0)
      const err = await runBatch(batch)
      if (err) await logProblem(`补切提示词失败：${String(err?.message ?? err).slice(0, 600)}`)
      await saveBatch(batch)
      const after = batch.reduce((sum, row) =>
        sum + missingSentenceIndexes(collected.get(row.seg.id), row.sentences.length).length, 0)
      retryStall = (err || after >= before) ? retryStall + 1 : 0
      report(offset + done, `已补问 ${Math.min(i + RETRY_BATCH, missingRows.length)}/${missingRows.length} 段`)
      if (retryStall >= 3) {
        await logProblem(`模型连续 ${retryStall} 次补问没有进展，停止补问，剩余用旁白兜底`)
        break
      }
    }
  }

  // 本地质检不花钱：缺字段/缺景别/模糊数量/否定句，先把可改进项写进项目日志
  const weak = []
  for (const row of requested) {
    const prompts = collected.get(row.seg.id) ?? []
    prompts.forEach((text, index) => {
      const issues = auditSentencePrompt(text)
      if (issues.length) weak.push({ seg: row.seg.idx + 1, index: index + 1, issues })
    })
  }
  if (weak.length) {
    const sample = weak.slice(0, 3)
      .map(entry => `第 ${entry.seg} 段第 ${entry.index} 句 ${entry.issues.join('/')}`)
      .join('；')
    await logProblem(`提示词质检：${weak.length} 句有可改进项（${sample}${weak.length > 3 ? '…' : ''}）`)
  }

  // 补问后仍缺的句子会写成 needsRepair 兜底；绝不能当成「切完了」继续出图。
  const stillMissing = requested
    .map(row => ({ row, indexes: missingSentenceIndexes(collected.get(row.seg.id), row.sentences.length) }))
    .filter(entry => entry.indexes.length)
  const missingCount = stillMissing.reduce((sum, entry) => sum + entry.indexes.length, 0)
  const missingSegs = stillMissing.map(entry => entry.row.seg.idx + 1).join('、')
  if (stillMissing.length) {
    await logProblem(`按句切分缺 ${missingCount} 句（第 ${missingSegs} 段），已标记为待补切，未出图`)
  }

  // 只写本轮真正拿到过提示词的段；从未尝试的段保持原样，别把旧图/旧提示词清掉。
  const touched = requested.filter(row =>
    (collected.get(row.seg.id) ?? []).some(text => String(text ?? '').trim()))
  await store.mutate(draft => {
    const target = findItem(draft, itemId)
    applySentenceShotRows(target, touched, collected)
    return null
  })
  return {
    segments: requested.length,
    saved: touched.length,
    shots: requested.reduce((sum, row) => sum + row.sentences.length, 0),
    incomplete: missingCount,
    missingSegs,
  }
}

/** 单次外部调用的临时失败重试：500/限流/超时都可能是一次性的，别让它拖垮整批。 */
async function withTransientRetry(fn, { signal, attempts = 3, baseMs = 300 } = {}) {
  let last = null
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if (signal?.aborted) throw new Error('已停止')
    try {
      return await fn()
    } catch (err) {
      last = err
      if (signal?.aborted || err?.name === 'AbortError') throw err
      if (attempt === attempts - 1) break
      await new Promise(resolve => {
        const onAbort = () => { clearTimeout(timer); resolve() }
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort)
          resolve()
        }, baseMs * 2 ** attempt)
        signal?.addEventListener('abort', onAbort, { once: true })
      })
    }
  }
  throw last
}

/**
 * 旁白文件名。重配同一段必须沿用原 audioPath：补冷开场会让 segments[].idx 整体后移，
 * 再按 idx 命名就会把第一章的 s001.mp3 覆盖成冷开场音频（成片会重播片头 + 20 秒静音）。
 * 新段按 audioPrefix → imagePrefix → 段号；冷开场用 audioPrefix（cold）避开正片 s001。
 */
export function audioNameFor(seg) {
  const existing = String(seg?.audioPath ?? '').trim()
  const hit = existing.match(/^audio\/([A-Za-z0-9_.-]+\.mp3)$/)
  if (hit) return hit[1]
  const explicit = String(seg?.audioPrefix ?? '').trim()
  if (/^[A-Za-z0-9_-]{1,20}$/.test(explicit)) return `${explicit}.mp3`
  const imagePrefix = String(seg?.imagePrefix ?? '').trim()
  if (/^[A-Za-z0-9_-]{1,20}$/.test(imagePrefix)) return `${imagePrefix}.mp3`
  return `s${String((Number(seg?.idx) || 0) + 1).padStart(3, '0')}.mp3`
}

/**
 * 生图文件名。已有图路径优先原地复用：补冷开场会让 segments[].idx 整体后移，
 * 派生项目还会出现两个段共用同一个源前缀（s001-5 和 s001-8）；再按段号重新命名
 * 就会互相覆盖。冷开场段用显式 imagePrefix（cold）避开正片 s001。
 */
export function imageNameFor(seg, shot) {
  const existing = String(shot?.imagePath ?? '').trim()
  const hit = existing.match(/^images\/([A-Za-z0-9_.-]+\.png)$/)
  if (hit) return hit[1]
  const explicit = String(seg?.imagePrefix ?? '').trim()
  const prefix = /^[A-Za-z0-9_-]{1,20}$/.test(explicit)
    ? explicit
    : `s${String((Number(seg?.idx) || 0) + 1).padStart(3, '0')}`
  return shot
    ? `${prefix}-${(Number(shot.idx) || 0) + 1}.png`
    : `${prefix}.png`
}


/**
 * 竖版文件名：横版 s001-3.png → 竖版 v-s001-3.png。
 * 放在同一个 images 目录，媒体 URL 走同一套路径规则。
 */
export function verticalImageNameFor(seg, shot) {
  const base = imageNameFor(seg, shot)
  return base.startsWith('v-') ? base : `v-${base}`
}

/**
 * 把一条横屏提示词改成竖屏构图：只换画幅那一段，其余（人物、动作、光线）原样保留。
 *
 * 为什么不能直接裁切横版图：竖屏的主体偏上、下部留给字幕，
 * 横版图的构图留白方向相反，裁完会切掉人物或把主体压到中间。
 * 也不能只把 Aspect 换掉 —— 那样模型还是按横版习惯构图，人物会挤在两侧。
 */
export function verticalPromptFor(prompt, { burnSubtitles = true } = {}) {
  return normalizeFraming(String(prompt ?? ''), {
    aspect: 'vertical 9:16 composition',
    burnSubtitles,
  })
}


/**
 * 出一张竖版图（9:16）：同一句的提示词按竖屏构图改写，单独出图、单独记路径。
 *
 * 母版出齐横竖两套图之后，小红书和 X 版本直接复用竖版图，
 * 不用再为每个平台重画一遍 —— 这是「只改横竖比」省下来的主要成本。
 */
async function drawVerticalShot(ctx, store, secrets, itemId, seg, shot, note, { signal }) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const dirs = await store.ensureItemDirs(itemId)
  // 竖版固定 1152×2048（9:16）：母版的横版尺寸不能拿来裁，构图得重画
  const width = 1152
  const height = 2048
  const source = String(shot?.prompt || seg.imagePrompt || shot?.text || '').slice(0, 1200)
  const prompt = verticalPromptFor(withCompleteChinaMap(source), { burnSubtitles: settings.burnSubtitles === true })
  const fix = String(note ?? '').trim().slice(0, 300)
  const compact = STRUCTURED_SENTENCE_PROMPT.test(prompt)
  const hint = anchorHint(item, prompt, { compact })
  const content = fix
    ? withAnchorHint(`画面要求：${fix}。${prompt}`, hint, { compact })
    : withAnchorHint(prompt, hint, { compact })
  const norm = await withTransientRetry(async () => {
    const raw = await generateImage(settings, secrets, {
      content, width, height, references: referenceImages(item, prompt, dirs, settings), signal,
    })
    return normalizeImageBuffer(raw, dirs, width, height, signal)
  }, { signal })
  const name = verticalImageNameFor(seg, shot)
  await writeFile(join(dirs.images, name), norm.buffer)
  await store.mutate(draft => {
    const target = findItem(draft, itemId)
    const row = target.segments.find(one => one.id === seg.id)
    if (!row) return null
    // 段级出图的项目（shotMode=segment，默认值）没有 shots，图落在段上：
    // 这里不认段级分支的话，图生成成功也记不下来，过审判据永远数不到竖版图
    if (!shot) {
      row.verticalImagePath = `images/${name}`
      row.verticalImageAt = Date.now()
      row.verticalImageSize = `${norm.width}×${norm.height}`
    } else {
      const hit = (row.shots ?? []).find(one => one.id === shot.id)
      if (hit) {
        hit.verticalImagePath = `images/${name}`
        hit.verticalImageAt = Date.now()
        hit.verticalImageSize = `${norm.width}×${norm.height}`
      }
    }
    target.updatedAt = new Date().toISOString()
    return null
  })
  return { path: `images/${name}` }
}

/**
 * 补齐竖版图：母版的每一句都缺竖版图时才画。
 * 已经出的竖版图不重画，除非 force。
 */
export async function startVerticalImages(ctx, store, secrets, itemId, onlyIds, note, { force = false } = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  if (!item.segments.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  const only = new Set(Array.isArray(onlyIds) ? onlyIds.map(String) : [])
  const targets = []
  for (const seg of item.segments) {
    if (only.size && !only.has(seg.id)) continue
    const shots = Array.isArray(seg.shots) && seg.shots.length ? seg.shots : [null]
    for (const shot of shots) {
      if (shot && shot.verticalImagePath && !force) continue
      if (!shot && !seg.imagePath) continue
      targets.push({ seg, shot })
    }
  }
  if (!targets.length) return { skipped: item.segments.length }

  return startTask(itemId, 'image', 1, async ({ report, signal }) => {
    report(0, `准备出 ${targets.length} 张竖版图`, targets.length)
    let done = 0
    let failed = 0
    for (const target of targets) {
      if (signal.aborted) throw new Error('已停止')
      try {
        await drawVerticalShot(ctx, store, secrets, itemId, target.seg, target.shot, note, { signal })
        done += 1
        report(done, `已完成 ${done}/${targets.length} 张竖版图`, targets.length)
      } catch (err) {
        if (signal.aborted) throw err
        failed += 1
        await store.mutate(draft => {
          const row = findItem(draft, itemId)?.segments.find(one => one.id === target.seg.id)
          if (!row) return null
          const text = `竖版图生成失败：${String(err?.message ?? err).slice(0, 100)}`
          // 段级出图没有 shots 可挂，失败写回段上，不然段级项目连失败都看不见
          if (!target.shot) { row.error = text; return null }
          const hit = (row.shots ?? []).find(one => one.id === target.shot.id)
          if (hit) hit.error = text
          return null
        }).catch(() => {})
      }
    }
    if (failed && !done) throw new Error(`竖版图一张都没出成功（${failed} 张失败）`)
    return { done, failed }
  })
}

export async function startImages(ctx, store, secrets, itemId, onlyIds, note, { force = false } = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  if (!item.segments.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  const dirs = await store.ensureItemDirs(itemId)
  const width = Number(settings.imageWidth) || 1152
  const height = Number(settings.imageHeight) || 2048
  const sentenceMode = settings.shotMode === 'sentence'
  const only = new Set(Array.isArray(onlyIds) ? onlyIds : [])
  // 显式指定分段（重出本段）或 force（全部重出）时才覆盖已有图；
  // 从主按钮进来默认只补缺图——250 镜的长解说不能每次都全量重画。
  const overwrite = force || only.size > 0
  // 全部锁定 / 已经全出过图：不起任务，按老行为直接回 skipped
  const needsWork = row => {
    if (row.imageLocked) return false
    if ((row.shots ?? []).length) return overwrite || row.shots.some(shot => !shot.imagePath)
    if (!row.text) return false
    // 一句一镜还没切句的段，后面还要按句拆图
    if (sentenceMode) return true
    return overwrite || !row.imagePath
  }
  const drawable = item.segments.some(row => (!only.size || only.has(row.id)) && needsWork(row))
  if (!drawable) return { skipped: item.segments.length }

  return startTask(itemId, 'image', 1, async ({ report, signal }) => {
    // 一句一镜：先把没切过的段按句切开（模型只写提示词，不动旁白）
    if (sentenceMode) {
      const fresh = findItem(await store.read(), itemId)
      const need = fresh.segments.filter(row => row.text && !(row.shots ?? []).length && !row.imageLocked && (!only.size || only.has(row.id)))
      if (need.length) {
        report(0, `正在按句切分（${need.length} 段）…`, Math.max(1, need.length))
        const planned = await planSentenceShots(ctx, store, itemId, {
          onlyIds: need.map(row => row.id), signal, report, offset: 0,
        })
        if (planned.incomplete) {
          throw new Error(`切句未完成：还缺 ${planned.incomplete} 句（第 ${planned.missingSegs} 段）。先补切，再出图`)
        }
      }
    }

    // 重新读：切分刚写过状态
    const fresh = findItem(await store.read(), itemId)
    // 出图前硬闸门：一句一镜的每一句都必须是合格的结构化提示词，
    // 否则会把旁白原句送去生图，人物和场景必然走样。
    if (sentenceMode) {
      const bad = []
      for (const seg of fresh.segments ?? []) {
        if (only.size && !only.has(seg.id)) continue
        if (seg.imageLocked) continue
        if (!(seg.shots ?? []).length) {
          bad.push(`第 ${seg.idx + 1} 段（未切句）`)
          continue
        }
        for (const shot of seg.shots) {
          const issues = sentencePromptRepairIssues(shot.prompt, shot.text)
          if (issues.length) bad.push(`第 ${seg.idx + 1} 段第 ${shot.idx + 1} 句`)
        }
      }
      if (bad.length) {
        throw new Error(`有 ${bad.length} 句提示词未生成或不可用（${bad.slice(0, 5).join('、')}${bad.length > 5 ? '…' : ''}），先点「补切缺提示词」再出图`)
      }
    }
    const targets = []
    for (const seg of fresh.segments ?? []) {
      if (only.size && !only.has(seg.id)) continue
      if (seg.imageLocked) continue
      if ((seg.shots ?? []).length) {
        for (const shot of seg.shots) {
          // 主按钮只补缺图；分段重出 / 全部重出才覆盖已有画面
          if (!overwrite && shot.imagePath) continue
          targets.push({ seg, shot })
        }
      } else if (seg.text) {
        if (!overwrite && seg.imagePath) continue
        targets.push({ seg, shot: null })
      }
    }
    if (!targets.length) return { skipped: fresh.segments.length }
    // 单段重出时，用户写的那句修改意见应用到这一段的每一句画面
    const fix = note && only.size === 1 ? String(note).trim().slice(0, 300) : ''
    report(0, `准备出 ${targets.length} 张画面`, targets.length)

    let done = 0
    let failed = 0
    let cursor = 0
    // 2–3 路并发：本机 ComfyUI 单卡同时跑太多反而抢显存，平台通道则能明显缩短等待
    const workers = Math.max(1, Math.min(3, targets.length))
    const inner = new AbortController()
    const onOuterAbort = () => inner.abort()
    if (signal.aborted) inner.abort()
    else signal.addEventListener('abort', onOuterAbort, { once: true })
    let firstError = null

    const drawOne = async ({ seg, shot }) => {
      if (sentenceMode && shot) {
        const issues = sentencePromptRepairIssues(shot.prompt, shot.text)
        if (issues.length) {
          throw new Error(`第 ${seg.idx + 1} 段第 ${shot.idx + 1} 句提示词不可用（${issues.join('、')}），先补切再出图`)
        }
      }
      const base = withCompleteChinaMap(String(shot?.prompt || seg.imagePrompt || seg.text || '').slice(0, 1200))
      // 一句一镜的新提示词已经自包含人物外貌，只补一张定稿短卡，不再追加整段设定
      const compact = STRUCTURED_SENTENCE_PROMPT.test(base)
      const hint = anchorHint(item, base, { compact })
      const content = fix
        ? withAnchorHint(`画面要求：${fix}。${base}`, hint, { compact })
        : withAnchorHint(base, hint, { compact })
      const norm = await withTransientRetry(async () => {
        const raw = await generateImage(settings, secrets, {
          content, width, height, references: referenceImages(item, base, dirs, settings), signal: inner.signal,
        })
        return normalizeImageBuffer(raw, dirs, width, height, inner.signal)
      }, { signal: inner.signal })
      const name = imageNameFor(seg, shot)
      await writeFile(join(dirs.images, name), norm.buffer)
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        const row = target.segments.find(one => one.id === seg.id)
        if (!row) return null
        const error = norm.turned ? `模型返回了横图（${norm.width}×${norm.height}），建议重出` : null
        if (shot) {
          const hit = (row.shots ?? []).find(one => one.id === shot.id)
          if (hit) {
            hit.imagePath = `images/${name}`
            hit.imageAt = Date.now()
            hit.imageSize = `${norm.width}×${norm.height}`
            // 每张图单独记住这次实际用的提示词，重出后还能点开对比/修改
            hit.lastPrompt = content.slice(0, 800)
            hit.error = error
          }
          // 段上的代表图始终指第一张；没有第一张时用当前这张顶上
          if (!row.imagePath || shot.idx === 0) {
            row.imagePath = `images/${name}`
            row.imageAt = Date.now()
            row.imageSize = `${norm.width}×${norm.height}`
          }
        } else {
          row.imagePath = `images/${name}`
          row.imageAt = Date.now()
          row.imageSize = `${norm.width}×${norm.height}`
        }
        row.lastPrompt = content.slice(0, 800)
        row.error = error
        target.updatedAt = new Date().toISOString()
        return null
      })
    }

    const runOne = async () => {
      for (;;) {
        if (inner.signal.aborted) throw new Error('已停止')
        const index = cursor
        cursor += 1
        if (index >= targets.length) return
        const target = targets[index]
        report(done, `画第 ${index + 1}/${targets.length} 张`, targets.length)
        try {
          await drawOne(target)
          done += 1
          report(done, `已完成 ${done}/${targets.length} 张`, targets.length)
        } catch (err) {
          // 用户停止：立刻收手，别把取消当成单张失败继续画
          if (signal.aborted || inner.signal.aborted) throw err
          if (!firstError) firstError = err
          failed += 1
          const message = String(err?.message ?? err).slice(0, 120)
          await store.mutate(draft => {
            const row = findItem(draft, itemId)?.segments.find(one => one.id === target.seg.id)
            if (!row) return null
            if (target.shot) {
              const hit = (row.shots ?? []).find(one => one.id === target.shot.id)
              if (hit) hit.error = `生成失败：${message}`
            } else {
              row.error = `生成失败：${message}`
            }
            return null
          }).catch(() => {})
          report(done, `${failed} 张失败，继续画剩下的`, targets.length)
        }
      }
    }

    try {
      await Promise.allSettled(Array.from({ length: workers }, runOne))
    } finally {
      signal.removeEventListener('abort', onOuterAbort)
    }
    if (signal.aborted) throw new Error('已停止')
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.render = null
      target.log.push({ at: new Date().toISOString(), text: `出图：${targets.length} 张 · ${styleLabel(settings.visualStyle)}${sentenceMode ? ' · 一句一镜' : ''}` })
      return null
    })
    if (failed) {
      throw new Error(`有 ${failed} 张失败（${String(firstError?.message ?? firstError).slice(0, 100)}）；已出的图保留，再点「补缺图」只补失败的`)
    }
    return { done, total: targets.length }
  }, { timeoutMs: 60 * 60 * 1000 })
}

/**
 * 只重写某一句的画面描述，不自动重画。
 * 图一多，批量切句偶尔会漏句，兜底成旁白原句；这个接口按当前风格/角色/参考图
 * 单独补写这一条，写回 shot.prompt，用户确认后再点「重出」。
 */
async function rewriteShotPrompt(ctx, store, itemId, segId, shotId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const seg = (item.segments ?? []).find(row => row.id === segId)
  const shots = Array.isArray(seg?.shots) ? seg.shots : []
  const index = shots.findIndex(row => row.id === shotId)
  const shot = index >= 0 ? shots[index] : null
  if (!seg || !shot) throw Object.assign(new Error('找不到这一句'), { status: 404 })
  if (!String(shot.text ?? '').trim()) throw Object.assign(new Error('这一句没有旁白，无法重写提示词'), { status: 400 })

  const aspect = aspectPhrase(settings.imageWidth, settings.imageHeight)
  const burnSubtitles = settings.burnSubtitles === true
  const system = buildSentenceShotSystem({
    aspect,
    burnSubtitles,
    style: settings.visualStyle,
    character: settings.character,
    appearance: settings.appearance,
    anchors: item.anchors,
  })
  const prev = index > 0 ? shots[index - 1] : null
  const next = index < shots.length - 1 ? shots[index + 1] : null
  const prevPrompt = STRUCTURED_SENTENCE_PROMPT.test(String(prev?.prompt ?? ''))
    ? String(prev.prompt).slice(0, 500)
    : ''
  const { text, model } = await callModel(ctx, {
    system,
    user: buildSingleSentencePrompt({
      text: seg.text,
      sentence: shot.text,
      index,
      total: shots.length,
      prevText: prev?.text ?? '',
      nextText: next?.text ?? '',
      prevPrompt,
    }),
    maxTokens: 1600,
    route: item.model ?? null,
    reasoningPreference: 'structured',
  })
  let parsed
  try {
    parsed = extractJson(text)
  } catch (err) {
    throw new Error(`模型没有返回可解析的 JSON（${err.message}）`)
  }
  const normalized = normalizeSentencePrompts(parsed, [{ sentences: [shot.text] }], { aspect, burnSubtitles })
  const prompt = String((normalized.get(0) ?? [])[0] ?? '').trim()
  if (!prompt) throw new Error('模型没有返回这一句的提示词，再点一次重写')
  const issues = sentencePromptRepairIssues(prompt, shot.text)
  if (issues.length) throw new Error(`模型返回的提示词仍不可用（${issues.join('、')}），再点一次重写`)

  await store.mutate(draft => {
    const target = findItem(draft, itemId)
    const row = (target.segments ?? []).find(one => one.id === segId)
    const hit = (row?.shots ?? []).find(one => one.id === shotId)
    if (!hit) throw Object.assign(new Error('这一句已被删除，刷新后再试'), { status: 404 })
    hit.prompt = prompt
    hit.promptSource = 'model'
    hit.needsRepair = false
    hit.error = null
    target.log.push({
      at: new Date().toISOString(),
      text: `重写第 ${seg.idx + 1} 段第 ${shot.idx + 1} 句的画面描述`,
    })
    return null
  })
  return { shotId, prompt, model }
}

/**
 * 重出某一句的画面：只画这一张，不动同段其他句。
 * promptOverride 是用户在「提示词」里改过的正文；给了就以它为准并写回该句，
 * 下次直接点「重出」也继续用新提示词，而不是退回模型原来写的那句。
 */
async function startOneShot(store, secrets, itemId, segId, shotId, note, promptOverride = '') {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const seg = (item.segments ?? []).find(row => row.id === segId)
  const shot = (seg?.shots ?? []).find(row => row.id === shotId)
  if (!seg || !shot) throw Object.assign(new Error('找不到这一句'), { status: 404 })
  const dirs = await store.ensureItemDirs(itemId)
  const width = Number(settings.imageWidth) || 1152
  const height = Number(settings.imageHeight) || 2048
  return startTask(itemId, 'image', 1, async ({ report, signal }) => {
    report(0, '正在重出这一句…')
    const override = String(promptOverride ?? '').trim().slice(0, 1200)
    if (settings.shotMode === 'sentence' && !override) {
      const issues = sentencePromptRepairIssues(shot.prompt, shot.text)
      if (issues.length) {
        throw new Error(`第 ${seg.idx + 1} 段第 ${shot.idx + 1} 句提示词不可用（${issues.join('、')}），先补切再重出`)
      }
    }
    const base = override || String(shot.prompt || seg.imagePrompt || shot.text || '').slice(0, 1200)
    const fix = String(note ?? '').trim().slice(0, 300)
    const compact = STRUCTURED_SENTENCE_PROMPT.test(base)
    const hint = anchorHint(item, base, { compact })
    const content = fix
      ? withAnchorHint(`画面要求：${fix}。${base}`, hint, { compact })
      : withAnchorHint(base, hint, { compact })
    const norm = await withTransientRetry(async () => {
      const raw = await generateImage(settings, secrets, {
        content, width, height, references: referenceImages(item, base, dirs, settings), signal,
      })
      return normalizeImageBuffer(raw, dirs, width, height, signal)
    }, { signal })
    const name = imageNameFor(seg, shot)
    await writeFile(join(dirs.images, name), norm.buffer)
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      const row = target.segments.find(one => one.id === segId)
      const hit = (row?.shots ?? []).find(one => one.id === shotId)
      if (hit) {
        hit.imagePath = `images/${name}`
        hit.imageAt = Date.now()
        hit.imageSize = `${norm.width}×${norm.height}`
        if (override) hit.prompt = override
        hit.lastPrompt = content.slice(0, 800)
        hit.error = norm.turned ? `模型返回了横图（${norm.width}×${norm.height}），建议重出` : null
      }
      if (row && (!row.imagePath || shot.idx === 0)) {
        row.imagePath = `images/${name}`
        row.imageAt = Date.now()
        row.imageSize = `${norm.width}×${norm.height}`
      }
      if (row) row.lastPrompt = content.slice(0, 800)
      if (target) target.render = null
      return null
    })
    report(1, '出好了')
    return { path: `images/${name}` }
  }, { timeoutMs: 15 * 60 * 1000 })
}

/**
 * 每种画面风格各画一张同一题材的样图，摆在一起让用户挑。
 * 只看「电影写实」四个字选不出风格，看到图才知道哪张配这本书。
 */
async function startStyleSamples(store, secrets, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'samples'), { recursive: true })
  const content = String(item.angle || item.segments[0]?.imagePrompt || item.topic || '一处旧时的场景').trim()
  const styleIds = Object.keys(VISUAL_STYLES)
  const width = Number(settings.imageWidth) || 1152
  const height = Number(settings.imageHeight) || 2048
  return startTask(itemId, 'style-samples', styleIds.length, async ({ report, signal }) => {
    let done = 0
    for (const styleId of styleIds) {
      if (signal.aborted) throw new Error('已停止')
      report(done, `正在画「${styleLabel(styleId)}」`)
      const rawStyle = await generateImage({ ...settings, visualStyle: styleId }, secrets, { content, width, height, signal })
      const { buffer } = await normalizeImageBuffer(rawStyle, dirs, width, height, signal)
      const rel = `samples/style-${styleId}.png`
      await writeFile(join(dirs.base, rel), buffer)
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.samples = target.samples ?? {}
        target.samples.style = { ...(target.samples.style ?? {}), [styleId]: rel }
        return null
      })
      done += 1
      report(done, `已画好 ${done}/${styleIds.length}`)
    }
    return { count: done }
  })
}

/** 每个音色合成同一句话，点着听，听完再定。 */
async function startVoiceSamples(store, secrets, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'samples'), { recursive: true })
  if (!secrets.ttsKey) throw Object.assign(new Error('还没有配置音频密钥，去设置里填一次'), { status: 400 })
  const language = item.language === 'en' ? 'en' : 'zh'
  const fallback = language === 'en'
    ? 'This is a short sample of the narrator reading English narration for a history documentary.'
    : VOICE_SAMPLE_FALLBACK
  const sample = String(item.segments[0]?.text || fallback).slice(0, FIFTEEN_SECONDS_CHARS)
  const voices = voicesFor(settings.ttsProvider, language).map(row => row.id)
  return startTask(itemId, 'voice-samples', voices.length, async ({ report, signal }) => {
    let done = 0
    for (const voice of voices) {
      if (signal.aborted) throw new Error('已停止')
      report(done, `正在合成「${voice}」`)
      const buffer = await synthesize({
        endpoint: settings.ttsEndpoint,
        model: settings.ttsModel,
        key: secrets.ttsKey,
        voice,
        text: sample,
        signal,
        language,
        provider: settings.ttsProvider,
        groupId: settings.ttsGroupId,
      })
      const rel = `samples/voice-${voice.replace(/[^\w\u4e00-\u9fa5-]/g, '_')}.mp3`
      await writeFile(join(dirs.base, rel), buffer)
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.samples = target.samples ?? {}
        target.samples.voice = { ...(target.samples.voice ?? {}), [voice]: rel }
        return null
      })
      done += 1
      report(done, `已合成 ${done}/${voices.length}`)
    }
    return { count: done }
  })
}

/**
 * 生图服务返回的字节不能直接落盘：
 * 常见它给的是 JPEG（我们存成 .png），还可能带 EXIF 旋转标记——
 * 浏览器尊重标记、ffmpeg 或别的看图工具不尊重，同一张图在两边方向就不一样。
 * 所以统一用 ffmpeg 转成标准 PNG：旋转烘进像素、元数据清掉，谁看都一样。
 */
async function normalizeImageBuffer(buffer, dirs, wantW, wantH, signal) {
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const raw = join(dirs.work, `raw-${stamp}.img`)
  const out = join(dirs.work, `norm-${stamp}.png`)
  try {
    await writeFile(raw, buffer)
    await new Promise((resolve, reject) => {
      execFile(FFMPEG, ['-y', '-v', 'error', '-i', raw, '-map_metadata', '-1', '-frames:v', '1', out],
        { timeout: 60_000, signal }, err => (err ? reject(err) : resolve()))
    })
    const png = await readFile(out)
    let width = 0
    let height = 0
    try {
      const dict = await new Promise((resolve, reject) => {
        execFile(FFPROBE, ['-v', 'error', '-select_streams', 'v:0',
          '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out],
          { timeout: 20_000 }, (err, stdout) => (err ? reject(err) : resolve(String(stdout).trim())))
      })
      const [w, h] = dict.split(',').map(Number)
      width = w || 0
      height = h || 0
    } catch {
      // 读不到尺寸就交给调用方按未知处理
    }
    return { buffer: png, width, height, turned: Boolean(wantW && wantH && width === wantH && height === wantW) }
  } finally {
    await rm(raw, { force: true }).catch(() => {})
    await rm(out, { force: true }).catch(() => {})
  }
}

/** 试听样本文本：约 15 秒。实测这批音色 3.1 字/秒（64 字念了 20.5 秒），所以取 47 字。 */
const FIFTEEN_SECONDS_CHARS = 47
const VOICE_SAMPLE_FALLBACK = '话说这一桩旧事，得从头讲起，藏着一桩没人愿意提的往事。'

/** 定稿的参考图，转成一句话拼进分镜 prompt —— 保证人物前后长得像。 */
/** 一个参考条目的可匹配词：名字 + 手动填的关键词。 */
function anchorWords(row) {
  const words = [row?.name, ...(Array.isArray(row?.keywords) ? row.keywords : [])]
  return words.map(word => String(word ?? '').trim()).filter(Boolean)
}

/** 场景名取头尾两个字的别名：江阴要塞 → 江阴/要塞，长江江面 → 长江/江面。 */
function sceneAliases(row) {
  const name = String(row?.name ?? '')
  return new Set([name, ...[name.slice(0, 2), name.slice(-2)]].filter(part => part.length >= 2))
}

/** prompt 有没有点名这个参考：名字或关键词出现就算。 */
function mentionsAnchor(row, prompt) {
  const body = String(prompt || '')
  if (!body) return false
  return anchorWords(row).some(word => body.includes(word))
}

/**
 * 拼进 prompt 的形象约束。
 *
 * 只拼 prompt 点名的参考（人物名字/关键词、场景名或别名）。
 *
 * 以前没点名时会退回「宽匹配」：只要句子里出现「他 / 一名 / 数人」这类泛称，
 * 就把所有定稿人物一起塞进去。而人物描述动辄一两百字，几十字的画面描述被压成
 * 配角，模型只好把点到的角色排成一排交差——同一张「四人并排」反复出现在不同
 * 镜头里，画面和旁白自然对不上。人物的长相约束宁缺毋滥：没点名就不拼。
 *
 * compact：结构化逐句提示词已经写过人物外貌，这里只补一张 60 字以内的定稿短卡，
 * 既压住逐句重写产生的漂移，又不会用两百字设定盖过画面。
 */
export function anchorHint(item, prompt = '', { compact = false } = {}) {
  const approved = (item.anchors ?? [])
    .filter(row => row.approved && row.desc)
    // 结构化逐句提示词的 Environment 已经写了场景；再把「洛阳城门与街市」
    // 这类场景卡塞进室内镜头，会和「抄书廊房」打架。短卡只补人物。
    .filter(row => !compact || row.kind === 'person')
    .map(row => ({
      ...row,
      desc: compact ? compactDesc(visualAnchorDesc(row.desc), 60) : visualAnchorDesc(row.desc),
    }))
    .filter(row => row.desc)
  if (!approved.length) return ''
  const body = String(prompt || '').trim()
  if (!body) return ''
  const picked = approved.filter(row => mentionsAnchor(row, body)
    || (row.kind !== 'person' && [...sceneAliases(row)].some(alias => body.includes(alias))))
  if (!picked.length) return ''
  if (compact) {
    return `Consistency: ${picked.map(row => `${row.name}：${row.desc}`).join('；')}`
  }
  return `；关键形象必须与下列设定一致：${picked.map(row => `${row.name}（${row.desc}）`).join('；')}`
}

/**
 * 把形象约束放进去：短卡插在 Subject 之后、Environment 之前，
 * 不占句尾（句尾是模型最后读到的位置，长卡放那里会压过动作）。
 * 老提示词没有 Subject 段时退回末尾追加。
 */
export function withAnchorHint(prompt, hint, { compact = false } = {}) {
  const base = String(prompt ?? '')
  const block = String(hint ?? '').trim()
  if (!block) return base
  if (!compact) return `${base}${block}`
  // 结构化正文的字段之间可能是单换行，也可能是空行分段；按行找 Subject 最稳。
  const lines = base.split('\n')
  const at = lines.findIndex(line => /^Subject:/i.test(line.trim()))
  if (at < 0) return `${base}\n\n${block}`
  lines.splice(at + 1, 0, '', block)
  return lines.join('\n').replace(/\n{3,}/g, '\n\n')
}

/**
 * 出图参考图：定稿的人物标准像，且只在该镜点名了这个人物时用。
 * 文本描述解决不了「同一个人每镜换脸」，一张定稿图最直接；实测同一 seed
 * 挂图后服饰形制与脸都对得上（约慢一倍）。
 *
 * 三条边界：只挂人物（场景图会连构图/光线一起锁死）、只挂定稿（approved 是文件路径，
 * 没定稿就没有可挂的图）、每镜最多 1 张。云端通道在 generateImage 里会忽略这些图。
 */
export function referenceImages(item, prompt, dirs, settings) {
  const refs = []
  // 风格板永远排第一：它锁媒介和配色，人物定稿图锁脸，两者互不挤占。
  const styleRef = settings?.styleSheet === false ? '' : String(settings?.styleRef ?? '').trim()
  if (styleRef) refs.push(styleRef)
  if (settings?.anchorRefs !== false) {
    const body = String(prompt || '').trim()
    if (body) {
      refs.push(...(item.anchors ?? [])
        .filter(row => row.kind === 'person' && row.approved)
        .filter(row => mentionsAnchor(row, body))
        .map(row => join(dirs.base, row.approved))
        .slice(0, 1))
    }
  }
  return refs.slice(0, 2)
}

/**
 * 从稿子里抽出该统一形象的人物与场景。
 * 只抽真正反复出现的：每段都提一次的主角和主场景，临时出现的路人不算。
 *
 * 跑在后台任务里：signal 来自任务（用户点停止），单次模型调用另有 3 分钟上限，
 * 任一触发都能立刻结束，不会像同步路由那样一直挂到浏览器先超时。
 */
async function extractAnchors(ctx, store, itemId, { signal, report } = {}) {
  report?.(0, '正在读稿，提取人物与场景…')
  const timeout = AbortSignal.timeout(180_000)
  let callSignal = timeout
  if (signal) {
    if (typeof AbortSignal.any === 'function') {
      callSignal = AbortSignal.any([signal, timeout])
    } else {
      // 老 Node 没有 AbortSignal.any：把任务取消接到同一个控制器上
      const controller = new AbortController()
      const abort = () => controller.abort()
      if (signal.aborted) abort()
      else signal.addEventListener('abort', abort, { once: true })
      timeout.addEventListener('abort', abort, { once: true })
      callSignal = controller.signal
    }
  }
  const state = await store.read()
  const item = findItem(state, itemId)
  // 有稿子就按稿子抽，没有就按题材推断——参考图页排在写稿之前
  const script = item.segments.length
    ? item.segments.map((row, index) => `#${index + 1} ${row.text}`).join('\n')
    : '（还没有稿子，请根据题材判断这类故事里通常必须出现、且需要统一形象的人物与主场景）'
  let text
  try {
    ({ text } = await callModel(ctx, {
      route: item.model ?? null,
      maxTokens: 3000,
      signal: callSignal,
      onProgress: ({ text: written, reasoning }) => {
        if (written) report?.(0, `模型已写 ${written} 字，正在整理…`)
        else if (reasoning) report?.(0, `模型正在思考（${reasoning} 字）…`)
        else report?.(0, '正在分析…')
      },
      system: `你在为一部竖屏旁白成片建立「人物与场景参考表」。读完全部旁白，列出其中需要保持同一形象的对象。

只列两类：
- person：有名有姓、反复出现的角色（主角、关键对手）。路人、群众、无名士兵不要列。
- scene：反复出现的核心地点（宫门、大殿、战场），只列一次。

每个对象给一段用于画图的形象描述：年龄、体型、服饰形制（用形状写，不要只写朝代名）、发型、随身物件、伤痕或特征；场景写建筑形制、材质、光源、气氛。描述要能直接喂给画图模型，不写人名以外的文字。

最多 8 条，按重要程度排序。

只输出 JSON：{"anchors":[{"name":"李世民","kind":"person","desc":"..."}]}`,
      user: `题材：${item.topic}\n\n旁白全文：\n${script}`,
    }))
  } catch (err) {
    // 用户点停止时别把「已停止」说成超时；只有模型调用自己的 3 分钟上限才算超时
    if (err?.name === 'TimeoutError' || (err?.name === 'AbortError' && !signal?.aborted)) {
      throw Object.assign(new Error('提取参考图超时（3 分钟），换个更快的模型再试'), { status: 504 })
    }
    throw err
  }
  report?.(0, '正在写入参考表…')
  const plan = extractJson(text)
  const rows = Array.isArray(plan.anchors) ? plan.anchors : []
  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'anchors'), { recursive: true })

  let added = 0
  const { state: next } = await store.mutate(draft => {
    const target = findItem(draft, itemId)
    target.anchors = target.anchors ?? []
    const known = new Set(target.anchors.map(row => row.name))
    for (const row of rows.slice(0, 8)) {
      const name = String(row?.name ?? '').trim().slice(0, 30)
      const desc = String(row?.desc ?? '').trim().slice(0, 600)
      if (!name || !desc || known.has(name)) continue
      known.add(name)
      target.anchors.push({
        id: newId('anc'),
        name,
        kind: row?.kind === 'scene' ? 'scene' : 'person',
        desc,
        keywords: [],
        candidates: [],
        approved: null,
        source: 'extract',
        at: new Date().toISOString(),
      })
      added += 1
    }
    return null
  })
  report?.(1, rows.length ? `参考表已更新（新增 ${added} 条）` : '没有找到需要统一形象的人物或场景')
  return { added, anchors: findItem(next, itemId).anchors ?? [] }
}

/** 给一个参考条目画一张候选图。 */


/**
 * 整篇切镜（只切不画）：验证「一段拆两三镜」到底可不可行，不花出图的钱。
 * 结果存 item.shotPreview，不影响正式字段。
 */
async function previewShots(ctx, store, itemId, onlyMissing, signal, report) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const segments = (item.segments ?? []).filter(row => row.text)
  if (!segments.length) throw Object.assign(new Error('还没有稿子'), { status: 400 })

  const collected = new Map()
  const batches = []
  for (let i = 0; i < segments.length; i += SHOT_BATCH) batches.push(segments.slice(i, i + SHOT_BATCH))

  let done = 0
  for (const batch of batches) {
    if (signal.aborted) throw new Error('已停止')
    report(done, `正在切第 ${done + 1}-${Math.min(segments.length, done + batch.length)} 段`)
    const { text } = await callModel(ctx, {
      system: SHOT_BATCH_SYSTEM,
      user: buildBatchPrompt(batch),
      maxTokens: 2000 + batch.length * 900,
      signal,
      route: item.model ?? null,
    })
    const got = normalizeBatchShots(extractJson(text), batch.length)
    batch.forEach((seg, index) => {
      const shots = got.get(index)
      if (shots) collected.set(seg.idx, shots)
    })
    done += batch.length
    report(done, `已切 ${done}/${segments.length} 段`)
  }

  // 汇成按段号排好的列表；缺的段标出来，别假装切全了
  const rows = segments.map(seg => ({
    segIdx: seg.idx,
    text: String(seg.text).slice(0, 200),
    shots: collected.get(seg.idx) ?? [],
    missing: !collected.has(seg.idx),
  }))

  await store.mutate(draft => {
    const target = findItem(draft, itemId)
    target.shotPreview = { at: new Date().toISOString(), rows }
    return null
  })

  const total = rows.reduce((sum, row) => sum + row.shots.length, 0)
  return { segments: rows.length, shots: total, missing: rows.filter(row => row.missing).length }
}

/**
 * 试切一段：让模型把这段旁白拆成 3 个镜头，再真画出来。
 * 只在验证阶段用——结果存 item.shotTrials，不碰正式的分镜字段。
 */
async function tryShots(ctx, store, secrets, itemId, segIdx, signal) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const seg = (item.segments ?? []).find(row => row.idx === segIdx)
  if (!seg?.text) throw Object.assign(new Error('这一段没有文字'), { status: 400 })
  const settings = effectiveSettings(state, item)
  const prev = (item.segments ?? []).find(row => row.idx === segIdx - 1)
  const dirs = await store.ensureItemDirs(itemId)
  const folder = join(dirs.base, 'shots-try')
  await mkdir(folder, { recursive: true })

  const { text } = await callModel(ctx, {
    system: SHOT_SYSTEM,
    user: buildShotPrompt({ text: seg.text, prevImage: prev?.imagePrompt }),
    maxTokens: 3000,
    signal,
    route: item.model ?? null,
  })
  const shots = normalizeShots(extractJson(text), 3)
  if (!shots.length) throw new Error('模型没有给出可用镜头，重试一次看看')

  const wantW = Number(settings.imageWidth) || 1152
  const wantH = Number(settings.imageHeight) || 2048
  const drawn = []
  let index = 0
  for (const shot of shots) {
    index += 1
    // 评论句标了 reuse：不新出图，明确告诉调用方「这镜沿用上一张」
    if (shot.reuse) {
      drawn.push({ ...shot, path: null })
      continue
    }
    const raw = await generateImage(settings, secrets, {
      content: shot.prompt || shot.desc,
      width: wantW,
      height: wantH,
      references: referenceImages(item, shot.prompt || shot.desc, dirs, settings),
      signal,
    })
    const { buffer } = await normalizeImageBuffer(raw, dirs, wantW, wantH, signal)
    const name = `shots-try/${segIdx + 1}-${index}.png`
    await writeFile(join(dirs.base, name), buffer)
    drawn.push({ ...shot, path: name })
  }

  await store.mutate(draft => {
    const row = findItem(draft, itemId)
    row.shotTrials = (row.shotTrials ?? []).filter(trial => trial.segIdx !== segIdx)
    row.shotTrials.push({ segIdx, at: new Date().toISOString(), shots: drawn })
    return null
  })
  return drawn
}

/** 画一张参考图的具体动作，单张与批量共用。 */
async function drawOneAnchor({ store, secrets, itemId, target, settings, dirs, instruction, signal }) {
  const tail = String(instruction ?? '').trim()
  const content = [target.desc, tail && `调整：${tail}`].filter(Boolean).join('。')
  const wantW = Number(settings.imageWidth) || 1152
  const wantH = Number(settings.imageHeight) || 2048
  const raw = await generateImage(settings, secrets, {
    content,
    width: wantW,
    height: wantH,
    signal,
  })
  const { buffer } = await normalizeImageBuffer(raw, dirs, wantW, wantH, signal)
  const name = `anchors/${target.id}-${Date.now()}.png`
  await writeFile(join(dirs.base, name), buffer)
  await store.mutate(draft => {
    const row = findItem(draft, itemId)
    const hit = (row.anchors ?? []).find(a => a.id === target.id)
    if (hit) {
      hit.candidates = [...(hit.candidates ?? []), name].slice(-6)
      // 用户改过描述就把改动留下，下次画图继续用
      if (tail) hit.desc = content.slice(0, 600)
    }
    return null
  })
  return name
}

async function drawAnchor(store, secrets, itemId, anchorId, instruction) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const target = (item.anchors ?? []).find(row => row.id === anchorId)
  if (!target) throw Object.assign(new Error('找不到这个参考条目'), { status: 404 })
  const settings = effectiveSettings(state, item)
  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'anchors'), { recursive: true })

  return startTask(itemId, 'anchor', 1, async ({ report, signal }) => {
    report(0, `正在画「${target.name}」`)
    const path = await drawOneAnchor({ store, secrets, itemId, target, settings, dirs, instruction, signal })
    report(1, '画好了')
    return { path }
  })
}

/** 一键画全部：只补没图的，定过稿的不动（除非显式重画）。 */
async function drawAllAnchors(store, secrets, itemId, redraw) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const all = item.anchors ?? []
  if (!all.length) throw Object.assign(new Error('还没有参考条目，先点「提取人物和场景」'), { status: 400 })
  const targets = redraw
    ? all
    : all.filter(row => !row.approved && !(row.candidates ?? []).length)
  if (!targets.length) {
    throw Object.assign(new Error('没有要画的：每条都已经有图了。要全部重画就勾上「重画」再点'), { status: 400 })
  }
  const settings = effectiveSettings(state, item)
  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'anchors'), { recursive: true })

  return startTask(itemId, 'anchor', targets.length, async ({ report, signal }) => {
    let done = 0
    for (const target of targets) {
      if (signal.aborted) throw new Error('已停止')
      report(done, `正在画「${target.name}」（${done + 1}/${targets.length}）`)
      await drawOneAnchor({ store, secrets, itemId, target, settings, dirs, signal })
      done += 1
      report(done, `已画 ${done}/${targets.length}`)
    }
    return { drawn: done }
  })
}

/** 合成核心：调用前必须确保音画齐全（由调用方检查）。 */
async function runRenderBody(store, itemId, report, signal, offset = 0) {
  const state = await store.read()
  let item = findItem(state, itemId)
  let settings = effectiveSettings(state, item)
  // 启动快照：合成期间稿子若被改过，这一版就和当前稿子对不上，不能写回成片
  const snapshot = item.segments.map(row => ({ id: row.id, text: row.text }))
  const missingAudio = item.segments.filter(row => !row.audioPath)
  const missingImage = item.segments.filter(row => (row.shots ?? []).length
    ? row.shots.some(shot => !shot.imagePath)
    : !row.imagePath)
  if (!item.segments.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  if (missingAudio.length) throw Object.assign(new Error(`还有 ${missingAudio.length} 段没配音`), { status: 400 })
  if (missingImage.length) throw Object.assign(new Error(`还有 ${missingImage.length} 段没出图，先去出图`), { status: 400 })

  // 横屏项目开渲前先准备 YouTube 封面并同步成视频首帧。
  // 失败不阻断成片，沿用原有首帧并在日志里留痕。
  if (Number(settings.width) > Number(settings.height)) {
    try {
      await ensureYouTubeVideoCover(store, itemId)
      const refreshed = await store.read()
      item = findItem(refreshed, itemId)
      settings = effectiveSettings(refreshed, item)
    } catch (err) {
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `视频封面跳过：${String(err.message).slice(0, 80)}` })
        return null
      }).catch(() => {})
    }
  }

  const dirs = await store.ensureItemDirs(itemId)
  // 背景音乐选了就必须存在：等片子渲染完才发现文件名不对，白等一场
  const bgmFile = settings.bgm ? bgmPath(settings.bgm) : ''
  if (settings.bgm) {
    const info = bgmFile ? await stat(bgmFile).catch(() => null) : null
    if (!info?.isFile()) {
      throw Object.assign(new Error(`背景音乐文件不存在：${settings.bgm}（放到 ${bgmDir()}）`), { status: 400 })
    }
  }
  const shots = new Array(item.segments.length)
  // 先确保编码器探测跑过，否则并发上限会误判成「无限制」
  await resolveEncoder()
  // 一句一镜：句界在开跑前一次算好，合成和字幕共用同一份，避免两边各算一套
  const shotTimings = new Map()
  for (const row of item.segments) {
    if (!(row.shots ?? []).length) continue
    const pauses = await probePauses(join(dirs.base, row.audioPath)).catch(() => [])
    shotTimings.set(row.id, planCuts({
      sentences: row.shots.map(shot => shot.text),
      audioSecs: row.audioSecs,
      pauses,
    }))
  }
  const wanted = Number(settings.renderWorkers) > 0
    ? Math.round(Number(settings.renderWorkers))
    : autoRenderWorkers()
  // 硬件编码有并发会话上限，开更多路只会让多出来的那几路被驱动拒绝
  const cap = maxParallelSessions()
  const workers = Math.max(1, Math.min(wanted, item.segments.length, cap))
  const capped = workers < wanted
  if (capped) {
    report(offset, `并行数从 ${wanted} 收到 ${workers}（硬件编码最多同时开 ${cap} 路）`)
  }
  let done = 0
  let cursor = 0
  // 运镜在段内按 seed 取：同一镜重渲还是同一种运动，不会这次推近下次横移
  const motionMode = settings.motion || 'auto'
  // 本次渲染内是否发生过硬件→CPU 降级。不能只靠 encoders.js 的 30 分钟 TTL：
  // 长渲染跑到 TTL 过期后全局标记会变回 false，这一版镜头却真的混了两种编码。
  let encoderFallback = false
  report(offset, `合成 ${item.segments.length} 个镜头（${workers} 路并行）`)

  // 并发池：N 路同时跑，谁空谁领下一个；结果按下标放回 shots，拼接顺序不变。
  // 任何一路失败都要让其它路立刻停：Promise.all 会先 reject，但失败的那路并不会
  // 停掉别人，它们会继续往同一批 work 文件里写。所以任务内自建 AbortController。
  const inner = new AbortController()
  const onOuterAbort = () => inner.abort()
  if (signal.aborted) inner.abort()
  else signal.addEventListener('abort', onOuterAbort, { once: true })
  let firstError = null
  const runOne = async () => {
    for (;;) {
      if (inner.signal.aborted) throw new Error('已停止')
      const index = cursor
      cursor += 1
      if (index >= item.segments.length) return
      const row = item.segments[index]
      const output = join(dirs.work, `shot-${String(row.idx + 1).padStart(3, '0')}.mp4`)
      try {
        const cuts = shotTimings.get(row.id)
        if (cuts && row.shots?.length) {
          // 一句一镜：每句一个无声镜头 → 段内拼好 → 整体套上这一段旁白
          const partDir = join(dirs.work, `seg-${String(row.idx + 1).padStart(3, '0')}`)
          await mkdir(partDir, { recursive: true })
          const spanFrames = Math.round(segmentSpan(row.audioSecs) * 30)
          const bounds = [0]
          for (let i = 0; i < row.shots.length - 1; i += 1) {
            const remain = row.shots.length - 1 - i
            const frame = Math.round(cuts[i + 1] * 30)
            bounds.push(Math.max(bounds[i] + 2, Math.min(frame, spanFrames - 2 * remain)))
          }
          bounds.push(spanFrames)
          const parts = []
          for (let i = 0; i < row.shots.length; i += 1) {
            const shot = row.shots[i]
            const shotFrames = bounds[i + 1] - bounds[i]
            const maxFrames = Number(settings.shotMaxSeconds) > 0
              ? Math.max(2, Math.round(Number(settings.shotMaxSeconds) * 30))
              : 0
            const slices = planShotSlices(shotFrames, maxFrames)
            for (let j = 0; j < slices.length; j += 1) {
              const part = join(partDir, `part-${i + 1}-${j + 1}.mp4`)
              await renderShotClip({
                image: join(dirs.base, shot.imagePath),
                output: part,
                frames: slices[j],
                width: settings.width,
                height: settings.height,
                kenBurns: settings.kenBurns !== false,
                // 长镜拆开后重新起幅；只有一片时继续尊重用户选的固定运镜
                motion: slices.length > 1 ? 'auto' : motionMode,
                motionSeed: row.idx * 1000 + i * 20 + j,
                grade: settings.grade || 'none',
                signal: inner.signal,
                onHardwareFallback: () => { encoderFallback = true },
              })
              parts.push(part)
            }
          }
          const silent = join(partDir, 'silent.mp4')
          await concatShots(parts, partDir, silent, { signal: inner.signal, forceReencode: encoderFallback })
          await muxSegmentAudio({
            video: silent,
            audio: join(dirs.base, row.audioPath),
            output,
            seconds: row.audioSecs,
            signal: inner.signal,
          })
        } else {
          await renderShot({
            image: join(dirs.base, row.imagePath),
            audio: join(dirs.base, row.audioPath),
            output,
            seconds: row.audioSecs,
            width: settings.width,
            height: settings.height,
            kenBurns: settings.kenBurns !== false,
            motion: motionMode,
            motionSeed: row.idx * 100,
            grade: settings.grade || 'none',
            signal: inner.signal,
            onHardwareFallback: () => { encoderFallback = true },
          })
        }
      } catch (err) {
        // 记下首个错误并让其它 worker 一起停
        if (!firstError) firstError = err
        inner.abort()
        throw err
      }
      shots[index] = output
      done += 1
      report(offset + done, `已完成 ${done}/${item.segments.length} 个镜头`)
    }
  }
  try {
    await Promise.allSettled(Array.from({ length: workers }, runOne))
  } finally {
    signal.removeEventListener('abort', onOuterAbort)
  }
  if (firstError) throw firstError
  if (signal.aborted) throw new Error('已停止')

  report(offset + done, '正在拼接整片…')
  const plain = join(dirs.renders, 'video.mp4')
  const trans = settings.transition && settings.transition !== 'none' ? settings.transition : null
  const tmpPlain = join(dirs.work, 'plain.mp4')
  // 硬切拼接走 -c copy；但本轮降级过就不能 copy（混合编码流），强制统一重编码。
  // 转场切片自己会记录是否混过编码器；这里再把本轮镜头的降级情况传进去。
  if (trans) {
    await concatWithFade(shots, dirs.work, tmpPlain, {
      transition: trans,
      signal,
      forceReencode: encoderFallback,
      onHardwareFallback: () => { encoderFallback = true },
    })
  } else await concatShots(shots, dirs.work, tmpPlain, { signal, forceReencode: encoderFallback })
  await rename(tmpPlain, plain)
  done += 1

  // 片头/封面都可能失败，字幕偏移只能按「真的接上了」算，不能按设置算
  let introApplied = false
  let coverApplied = false

  // 片头：HyperFrames 渲染标题卡，接在整片前面
  if (settings.intro === 'title') {
    report(offset + done, '正在渲染片头…')
    const introFile = join(dirs.work, 'intro.mp4')
    try {
      await renderIntroCard({
        title: item.title,
        subtitle: introSubtitle(item.angle),
        workDir: dirs.work,
        output: introFile,
        width: settings.width,
        height: settings.height,
        seconds: INTRO_SECONDS,
        signal,
      })
      const withIntro = join(dirs.renders, 'video-with-intro.mp4')
      await concatShots([introFile, plain], dirs.work, withIntro, { signal, forceReencode: encoderFallback })
      await rm(plain, { force: true }).catch(() => {})
      await copyFile(withIntro, plain)
      await rm(withIntro, { force: true }).catch(() => {})
      introApplied = true
    } catch (err) {
      // 用户点了停止就真的停：别把「取消」当成「片头失败」跳过继续往下跑
      if (signal.aborted) throw err
      // 片头是锦上添花，装不上就跳过，别让整片失败
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `片头跳过：${String(err.message).slice(0, 80)}` })
        return null
      })
    }
  }

  // 封面：作为成片第一帧，平台抓封面时就有图可抓
  const usesCover = Boolean(item.cover?.path) && settings.coverInVideo !== false
  if (usesCover) {
    report(offset + done, '正在把封面放进片头…')
    try {
      const coverClip = join(dirs.work, 'cover-clip.mp4')
      await renderCoverClip(join(dirs.base, item.cover.path), coverClip, {
        width: settings.width, height: settings.height, seconds: COVER_SECONDS, signal,
      })
      const withCover = join(dirs.renders, 'video-with-cover.mp4')
      await concatShots([coverClip, plain], dirs.work, withCover, { signal, forceReencode: encoderFallback })
      await rm(plain, { force: true }).catch(() => {})
      await copyFile(withCover, plain)
      await rm(withCover, { force: true }).catch(() => {})
      coverApplied = true
    } catch (err) {
      // 同上：取消不能被「封面跳过」吞掉
      if (signal.aborted) throw err
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `封面跳过：${String(err.message).slice(0, 80)}` })
        return null
      })
    }
  }

  // 片尾卡：讲完再落一张订阅卡。只加在长解说/横屏上——竖屏短片多四秒都是浪费。
  // 放在字幕时间轴之前算，是因为它只往后接，不影响片头位移。
  const wantsEndCard = settings.endCard !== false && (settings.width > settings.height || settings.format === 'long')
  if (wantsEndCard) {
    report(offset + done, '正在渲染片尾卡…')
    const endFile = join(dirs.work, 'endcard.mp4')
    try {
      await renderEndCard({
        title: item.title,
        eyebrow: item.language === 'en' ? 'THE END' : '本集完',
        subtitle: endCardCta(item.language),
        workDir: dirs.work,
        output: endFile,
        width: settings.width,
        height: settings.height,
        seconds: END_CARD_SECONDS,
        signal,
      })
      const withEnd = join(dirs.renders, 'video-with-end.mp4')
      await concatShots([plain, endFile], dirs.work, withEnd, { signal, forceReencode: encoderFallback })
      await rm(plain, { force: true }).catch(() => {})
      await copyFile(withEnd, plain)
      await rm(withEnd, { force: true }).catch(() => {})
    } catch (err) {
      // 和片头一样：取消不许被吞，渲染失败只记一笔、片子照发
      if (signal.aborted) throw err
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `片尾跳过：${String(err.message).slice(0, 80)}` })
        return null
      })
    }
  }

  // 字幕时间轴必须和成片对齐：转场会缩短全片、片头会让全片后移
  const hasFade = settings.transition && settings.transition !== 'none'
  const timelineOpts = {
    overlap: hasFade ? 0.4 : 0,
    offset: (introApplied ? INTRO_SECONDS : 0) + (coverApplied ? COVER_SECONDS : 0),
    width: settings.width,
    height: settings.height,
    // 英文字幕按单词换行、用拉丁字体；中文横屏 24 字、竖屏 17 字
    language: item.language === 'en' ? 'en' : 'zh',
  }
  const srtFile = join(dirs.renders, 'video.srt')
  const assFile = join(dirs.renders, 'video.ass')
  // 字幕要拿到和合成同一份句界：copy 一份带 start/end 的 shots 再交给布局函数
  const subsSegments = item.segments.map(row => {
    const cuts = shotTimings.get(row.id)
    if (!cuts || !(row.shots ?? []).length) return row
    return { ...row, shots: row.shots.map((shot, index) => ({ ...shot, start: cuts[index], end: cuts[index + 1] })) }
  })
  await writeFile(srtFile, buildSrt(subsSegments, timelineOpts), 'utf8')
  await writeFile(assFile, buildAss(subsSegments, {
    width: settings.width, height: settings.height, ...timelineOpts,
  }), 'utf8')
  // 章节时间戳直接落在 renders/ 里：贴进 YouTube 描述就是章节，不用再去发布页复制。
  // 没章节（短视频）就不写，避免留一个空文件冒充产物。
  const chapterRows = chapterTimeline(item.segments, item.outline, { overlap: timelineOpts.overlap, offset: timelineOpts.offset })
  if (chapterRows.length) {
    const lines = chapterRows.map(row => `${formatTimestamp(row.start)} ${row.title}`)
    await writeFile(join(dirs.renders, 'chapters.txt'), `${lines.join('\n')}\n`, 'utf8')
  }

  let finalPath = plain
  if (settings.burnSubtitles) {
    report(offset + done, '正在压字幕…')
    const burned = join(dirs.renders, 'video-subtitled.mp4')
    // 先写 .tmp，成功再改名。中途被打断只会留下临时文件，
    // 不会把上一版能播的成片覆盖成半成品。
    const tmpBurned = `${burned}.tmp.mp4`
    try {
      await burnSubtitles(plain, assFile, tmpBurned, { signal })
      await rename(tmpBurned, burned)
      finalPath = burned
    } catch (err) {
      await rm(tmpBurned, { force: true }).catch(() => {})
      throw err
    }
    done += 1
  }

  // 背景音乐放在字幕压制之后：片头、封面、字幕都已经就位，整片一起铺 BGM
  if (bgmFile) {
    report(offset + done, '正在混背景音乐…')
    const mixed = join(dirs.renders, 'video-bgm.mp4')
    const tmpMixed = `${mixed}.tmp.mp4`
    try {
      const preMixSecs = await probeDuration(finalPath)
      await mixBackgroundMusic(finalPath, tmpMixed, {
        file: bgmFile,
        volume: settings.bgmVolume,
        duck: settings.bgmDuck !== false,
        duration: preMixSecs,
        signal,
      })
      await rename(tmpMixed, mixed)
      finalPath = mixed
      done += 1
    } catch (err) {
      await rm(tmpMixed, { force: true }).catch(() => {})
      if (signal.aborted) throw err
      // BGM 是锦上添花：混音失败保留旁白版成片，并在项目日志里说清楚
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `背景音乐跳过：${String(err.message ?? err).slice(0, 80)}` })
        return null
      })
    }
  }

  // 响度归一放在 BGM 之后：旁白和音乐的相对电平已经定好，只把整片抬到平台目标
  if (settings.normalizeAudio !== false) {
    report(offset + done, '正在归一响度…')
    const normalized = join(dirs.renders, 'video-normalized.mp4')
    const tmpNormalized = `${normalized}.tmp.mp4`
    try {
      const preNormalizeSecs = await probeDuration(finalPath)
      await normalizeLoudness(finalPath, tmpNormalized, {
        duration: preNormalizeSecs,
        signal,
      })
      await rename(tmpNormalized, normalized)
      finalPath = normalized
      done += 1
    } catch (err) {
      await rm(tmpNormalized, { force: true }).catch(() => {})
      if (signal.aborted) throw err
      // 归一失败不阻断成片：保留上一版，并在项目日志里说清楚
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `响度归一跳过：${String(err.message ?? err).slice(0, 80)}` })
        return null
      })
    }
  }

  // finalPath 已经是绝对路径，不能再按项目目录拼一次
  const secs = await probeDuration(finalPath)
  const rel = finalPath.startsWith(dirs.base) ? finalPath.slice(dirs.base.length + 1) : finalPath
  // 记下干净母版的大小/时间：比当前成片旧或被截断时，竖版派生不要拿它。
  const cleanInfo = await stat(plain).catch(() => null)
  // 写回前最后确认一次：用户可能刚点「停止」，别把半成品记成当前成片
  if (signal.aborted) throw new Error('已停止')
  await store.mutate(draft => {
    const target = findItem(draft, itemId)
    // 启动快照和当前分段不一致（合成期间改过稿）：这版作废，别把旧结果写成「当前成片」
    const then = snapshot.map(row => row.id + '\u0000' + row.text)
    const now = target.segments.map(row => row.id + '\u0000' + row.text)
    if (now.length !== then.length || now.some((key, index) => key !== then[index])) {
      throw new Error('合成期间稿子被改过，这一版作废，请重新点「合成」')
    }
    target.render = {
      path: rel,
      secs: secs ? Math.round(secs * 10) / 10 : 0,
      subtitles: Boolean(settings.burnSubtitles),
      srtPath: srtFile.slice(dirs.base.length + 1),
      // 竖版派生片用这份干净母版重新压字幕；老项目没有这个字段就回落到 renders/video.mp4
      cleanPath: plain.slice(dirs.base.length + 1),
      cleanSize: cleanInfo?.size ?? null,
      cleanMtimeMs: cleanInfo?.mtimeMs ?? null,
      at: new Date().toISOString(),
    }
    target.log.push({ at: new Date().toISOString(), text: `合成：${Math.round(secs || 0)} 秒` })
    target.updatedAt = new Date().toISOString()
    return null
  })
  // 封面顺手补齐：成片一出来就有可用的缩略图/竖版封面，不用再回发布页点一次。
  // 只在缺图时补，不覆盖手调过的；失败只记日志，绝不影响成片。
  try {
    const publish = await store.readPublish(itemId)
    report(offset + done, '正在生成封面…')
    if (settings.width > settings.height) {
      const existing = publish.coverYoutube?.path
        ? await stat(join(dirs.base, publish.coverYoutube.path)).catch(() => null)
        : null
      if (!existing?.isFile()) await makeYouTubeCover(store, itemId, {})
    } else if (!publish.cover?.path) {
      await makePublishCover(store, itemId, {})
    }
  } catch (err) {
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.log.push({ at: new Date().toISOString(), text: `封面跳过：${String(err.message).slice(0, 80)}` })
      return null
    }).catch(() => {})
  }

  report(offset + done, '合成完成')
  return { path: rel, secs }
}

/**
 * 生成视频封面：底图（分镜图 / 参考图）+ 标题文字，输出平台竖版尺寸。
 * 标题走 textfile 传，避免中文和特殊符号在 drawtext 里转义出错。
 */
async function renderCoverImage(store, itemId, { ref, title, width = 1206, height = 2160, maxText = 40, layout = 'bottom', fontScale = 1 } = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const dirs = await store.ensureItemDirs(itemId)
  const text = String(title ?? item.title ?? '').trim().slice(0, maxText)
  if (!text) throw Object.assign(new Error('封面标题不能为空'), { status: 400 })

  // 解析底图：允许 segment:<id> / anchor:<id> / 直接给相对路径
  let basePath = null
  if (typeof ref === 'string' && ref.startsWith('segment:')) {
    const seg = item.segments.find(row => row.id === ref.slice(8))
    if (seg?.imagePath) basePath = join(dirs.base, seg.imagePath)
  } else if (typeof ref === 'string' && ref.startsWith('anchor:')) {
    const anchorId = ref.slice(7)
    const row = (item.anchors ?? []).find(a => a.id === anchorId)
    // 没定稿也没候选图时保持 null，走下面的 400 提示：join(base, '') 会得到项目目录本身
    const picked = row ? (row.approved || row.candidates?.[0] || '') : ''
    if (picked) basePath = join(dirs.base, picked)
  } else if (typeof ref === 'string' && ref && !ref.includes('..')) {
    basePath = join(dirs.base, ref)
  }
  if (basePath) {
    // ref 可能来自旧数据或被手改过的 state：只允许读项目目录里的文件，
    // 否则 ffmpeg 会把项目外的任意本地图片/视频当底图复制进 covers/
    const relBase = relative(resolve(dirs.base), resolve(basePath))
    if (!relBase || isAbsolute(relBase) || relBase === '..' || relBase.startsWith('..' + sep)) {
      throw Object.assign(new Error('底图路径无效'), { status: 400 })
    }
    const info = await stat(basePath).catch(() => null)
    // 目录（包括解析到项目根目录的情况）等于没有底图
    if (!info || info.isDirectory()) basePath = null
  }
  if (!basePath) throw Object.assign(new Error('没有可用的底图，先出图或定一张参考图'), { status: 400 })

  await mkdir(join(dirs.base, 'covers'), { recursive: true })
  const stamp = Date.now()
  const outName = `covers/cover-${stamp}.png`
  const outPath = join(dirs.base, outName)
  const textFile = join(dirs.work, `cover-title-${stamp}.txt`)
  // 宽高/字号在 try 里算，finally 之后还得用，所以先声明
  let w = 0
  let h = 0
  let scale = 1
  try {
    await writeFile(textFile, text, 'utf8')

    // 编码器要求宽高为偶数
    w = Math.round(width / 2) * 2
    h = Math.round(height / 2) * 2
    // 标题越长字号越小：20 字标题也要能压在 1080 宽的封面上
    const textLength = [...text].length
    scale = Math.min(1.6, Math.max(0.6, Number(fontScale) || 1))
    const fontSize = Math.max(24, Math.min(Math.round(w * 0.085 * scale), Math.floor((w * 0.78) / Math.max(4, textLength))))
    const band = Math.round(h * 0.42)
    const boxY = layout === 'top' ? 0 : h - band
    const textY = layout === 'top' ? String(Math.round(h * 0.14)) : `h-${Math.round(h * 0.2)}-text_h/2`
    const vf = [
      `scale=${w}:${h}:force_original_aspect_ratio=increase`,
      `crop=${w}:${h}`,
      // 文字区压一层暗带，保证白字在亮画面上也看得清
      `drawbox=x=0:y=${boxY}:w=${w}:h=${band}:color=black@0.45:t=fill`,
      `drawtext=fontfile=${escapeFilterPath(COVER_FONT)}:textfile=${escapeFilterPath(textFile)}:` +
        `fontsize=${fontSize}:fontcolor=white:borderw=${Math.max(2, Math.round(fontSize * 0.06))}:` +
        `bordercolor=black@0.85:x=(w-text_w)/2:y=${textY}`,
    ].join(',')

    await new Promise((resolve, reject) => {
      execFile(FFMPEG, ['-y', '-v', 'error', '-i', basePath, '-vf', vf, '-frames:v', '1', outPath],
        { timeout: 60_000 }, err => (err ? reject(new Error(`封面生成失败：${String(err.message).slice(0, 160)}`)) : resolve()))
    })
  } finally {
    // ffmpeg 失败（如底图是坏文件）时也要删掉临时标题文件，别在 work/ 里越积越多
    await rm(textFile, { force: true }).catch(() => {})
  }

  return { path: outName, title: text, width: w, height: h, layout: layout === 'top' ? 'top' : 'bottom', fontScale: scale, sourceRef: String(ref ?? '') }
}

/** 成片首帧用的封面：沿用原来的 9:16 竖版封面，存到 item.cover。 */
async function makeCover(store, itemId, { ref, title, width = 1206, height = 2160 } = {}) {
  const cover = await renderCoverImage(store, itemId, { ref, title, width, height })
  await store.mutate(draft => {
    // 出封面要跑一次 ffmpeg，期间可能有人起了新任务：落盘前再复核一次占用
    const conflict = busyConflictError(itemId, '项目正在跑任务，等结束再生成封面')
    if (conflict) throw conflict
    const target = findItem(draft, itemId)
    target.cover = { ...cover, source: String(ref || ''), at: new Date().toISOString() }
    target.updatedAt = new Date().toISOString()
    return null
  })
  return { cover }
}

/**
 * 封面底图引用还能不能用：重写稿后旧 segment id 会失效，
 * 复用旧 sourceRef 前必须按当前项目状态重新解析一遍，否则生成封面直接 400。
 */
async function coverRefUsable(store, item, ref) {
  const value = typeof ref === 'string' ? ref.trim() : ''
  if (!value) return false
  let rel = ''
  if (value.startsWith('segment:')) {
    const seg = item.segments.find(row => row.id === value.slice(8))
    if (!seg?.imagePath) return false
    rel = seg.imagePath
  } else if (value.startsWith('anchor:')) {
    const row = (item.anchors ?? []).find(a => a.id === value.slice(7))
    const picked = row ? (row.approved || row.candidates?.[0] || '') : ''
    if (!picked) return false
    rel = picked
  } else {
    if (value.includes('..')) return false
    rel = value
  }
  const info = await stat(join(store.itemDir(item.id), rel)).catch(() => null)
  return Boolean(info?.isFile())
}

/** 小红书发布封面：3:4，单独存 publish.cover，不覆盖成片首帧那张。 */
async function makePublishCover(store, itemId, { title, ref, layout, fontScale, textSource } = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const publish = await store.readPublish(itemId)
  const existing = publish.cover ?? null
  const fallbackTitle = String(publish.variants?.xiaohongshu?.title ?? item.title ?? '').trim()
  const typedTitle = typeof title === 'string' ? title.trim() : ''
  const useTitle = typedTitle || String(existing?.title ?? '').trim() || fallbackTitle || item.title
  // 复用上次的底图前先确认它还有效（重写稿后旧 segment id 已失效），不行就回落到当前分镜/参考图
  let sourceRef = typeof ref === 'string' && ref.trim() ? ref.trim() : String(existing?.sourceRef ?? '').trim()
  if (sourceRef && !(await coverRefUsable(store, item, sourceRef))) sourceRef = ''
  if (!sourceRef) sourceRef = defaultPublishCoverRef(item)
  const cover = await renderCoverImage(store, itemId, {
    ref: sourceRef,
    title: useTitle,
    width: PLATFORMS.xiaohongshu.cover.width,
    height: PLATFORMS.xiaohongshu.cover.height,
    maxText: 20,
    layout: layout || existing?.layout || 'bottom',
    fontScale: fontScale || existing?.fontScale || 1,
  })
  const source = textSource || (typedTitle ? 'manual' : (existing?.textSource || 'auto'))
  await store.mutatePublish(itemId, draft => {
    draft.cover = {
      path: cover.path,
      title: cover.title,
      width: cover.width,
      height: cover.height,
      at: new Date().toISOString(),
      sourceRef: cover.sourceRef,
      layout: cover.layout,
      fontScale: cover.fontScale,
      textSource: source,
    }
    return null
  })
  return cover
}

/** YouTube 缩略图：1280×720，单独存 publish.coverYoutube。 */
async function makeYouTubeCover(store, itemId, {
  title, headline, subline, badge, style, ref, textSource,
} = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const publish = await store.readPublish(itemId)
  const existing = publish.coverYoutube ?? null
  const fallbackTitle = String(publish.variants?.youtube?.title ?? item.title ?? '').trim()
  const typedTitle = typeof title === 'string' ? title.trim() : ''
  const typedHeadline = typeof headline === 'string' ? headline.trim() : ''
  const typedSubline = typeof subline === 'string' ? subline.trim() : undefined
  const typedBadge = typeof badge === 'string' ? badge.trim() : undefined
  const derived = deriveCoverCopy({
    title: fallbackTitle || item.title,
    angle: item.angle || item.outline?.angle,
    language: item.language,
    hook: item.outline?.coldOpen?.title ?? '',
  })
  const useHeadline = typedHeadline || typedTitle
    || String(existing?.headline ?? existing?.title ?? '').trim()
    || derived.headline
  const useSubline = typedSubline !== undefined
    ? typedSubline
    : String(existing?.subline ?? derived.subline ?? '').trim()
  const useBadge = typedBadge !== undefined
    ? typedBadge
    : String(existing?.badge ?? derived.badge ?? '').trim()
  const useStyle = style === undefined
    ? (['right', 'left', 'top'].includes(existing?.style) ? existing.style : 'right')
    : ['right', 'left', 'top'].includes(style) ? style : 'right'
  let sourceRef = typeof ref === 'string' && ref.trim() ? ref.trim() : ''
  if (!sourceRef) sourceRef = pickYouTubeCoverImage(item)
  if (!sourceRef) sourceRef = String(existing?.sourceRef ?? '').trim()
  if (sourceRef && !(await coverRefUsable(store, item, sourceRef))) sourceRef = ''
  if (!sourceRef) sourceRef = defaultPublishCoverRef(item)
  if (!sourceRef) throw Object.assign(new Error('没有可用的封面底图，先出分镜图'), { status: 400 })

  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'covers'), { recursive: true })
  const outName = `covers/youtube-${Date.now()}.png`
  const output = join(dirs.base, outName)
  await renderYouTubeCover({
    source: join(dirs.base, sourceRef),
    output,
    workDir: dirs.work,
    copy: {
      headline: useHeadline,
      subline: useSubline,
      badge: useBadge,
    },
    style: useStyle,
    width: PLATFORMS.youtube.cover.width,
    height: PLATFORMS.youtube.cover.height,
  })
  const cover = {
    path: outName,
    title: useHeadline,
    headline: useHeadline,
    subline: useSubline,
    badge: useBadge,
    style: useStyle,
    width: PLATFORMS.youtube.cover.width,
    height: PLATFORMS.youtube.cover.height,
    sourceRef,
  }
  const source = textSource
    || (typedHeadline || typedTitle || typedSubline !== undefined || typedBadge !== undefined
      ? 'manual'
      : (existing?.textSource || 'auto'))
  await store.mutatePublish(itemId, draft => {
    draft.coverYoutube = {
      path: cover.path,
      title: cover.title,
      headline: cover.headline,
      subline: cover.subline,
      badge: cover.badge,
      style: cover.style,
      width: cover.width,
      height: cover.height,
      at: new Date().toISOString(),
      sourceRef: cover.sourceRef,
      textSource: source,
    }
    return null
  })
  return cover
}

/** B站封面：4:3 1200×900，单独存 publish.coverBilibili。 */
async function makeBilibiliCover(store, itemId, {
  title, headline, subline, badge, style, ref, textSource,
} = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const publish = await store.readPublish(itemId)
  const existing = publish.coverBilibili ?? null
  const fallbackTitle = String(publish.variants?.bilibili?.title ?? item.title ?? '').trim()
  const typedTitle = typeof title === 'string' ? title.trim() : ''
  const typedHeadline = typeof headline === 'string' ? headline.trim() : ''
  const typedSubline = typeof subline === 'string' ? subline.trim() : undefined
  const typedBadge = typeof badge === 'string' ? badge.trim() : undefined
  const derived = deriveCoverCopy({
    title: fallbackTitle || item.title,
    angle: item.angle || item.outline?.angle,
    language: item.language,
    hook: item.outline?.coldOpen?.title ?? '',
  })
  const useHeadline = typedHeadline || typedTitle
    || String(existing?.headline ?? existing?.title ?? '').trim()
    || derived.headline
  const useSubline = typedSubline !== undefined
    ? typedSubline
    : String(existing?.subline ?? derived.subline ?? '').trim()
  const useBadge = typedBadge !== undefined
    ? typedBadge
    : String(existing?.badge ?? derived.badge ?? '').trim()
  const useStyle = style === undefined
    ? (['right', 'left', 'top'].includes(existing?.style) ? existing.style : 'right')
    : ['right', 'left', 'top'].includes(style) ? style : 'right'
  // 优先复用 B站自己的底图，其次复用 YouTube 封面底图，最后回落到分镜图
  let sourceRef = typeof ref === 'string' && ref.trim() ? ref.trim() : ''
  if (!sourceRef) sourceRef = String(existing?.sourceRef ?? publish.coverYoutube?.sourceRef ?? '').trim()
  if (!sourceRef) sourceRef = pickYouTubeCoverImage(item)
  if (sourceRef && !(await coverRefUsable(store, item, sourceRef))) sourceRef = ''
  if (!sourceRef) sourceRef = defaultPublishCoverRef(item)
  if (!sourceRef) throw Object.assign(new Error('没有可用的封面底图，先出分镜图'), { status: 400 })

  const dirs = await store.ensureItemDirs(itemId)
  await mkdir(join(dirs.base, 'covers'), { recursive: true })
  const outName = `covers/bilibili-${Date.now()}.png`
  const output = join(dirs.base, outName)
  await renderYouTubeCover({
    source: join(dirs.base, sourceRef),
    output,
    workDir: dirs.work,
    copy: {
      headline: useHeadline,
      subline: useSubline,
      badge: useBadge,
    },
    style: useStyle,
    width: PLATFORMS.bilibili.cover.width,
    height: PLATFORMS.bilibili.cover.height,
  })
  const cover = {
    path: outName,
    title: useHeadline,
    headline: useHeadline,
    subline: useSubline,
    badge: useBadge,
    style: useStyle,
    width: PLATFORMS.bilibili.cover.width,
    height: PLATFORMS.bilibili.cover.height,
    sourceRef,
  }
  const source = textSource
    || (typedHeadline || typedTitle || typedSubline !== undefined || typedBadge !== undefined
      ? 'manual'
      : (existing?.textSource || 'auto'))
  await store.mutatePublish(itemId, draft => {
    draft.coverBilibili = {
      path: cover.path,
      title: cover.title,
      headline: cover.headline,
      subline: cover.subline,
      badge: cover.badge,
      style: cover.style,
      width: cover.width,
      height: cover.height,
      at: new Date().toISOString(),
      sourceRef: cover.sourceRef,
      textSource: source,
    }
    return null
  })
  return cover
}

/**
 * 发布缩略图和视频首帧封面原本是两套字段。这里把已经生成的 YouTube
 * 缩略图同步成 item.cover，成片页和重新合成才会真的看到同一张封面。
 */
async function applyYouTubeCoverAsVideoCover(store, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const publish = await store.readPublish(itemId)
  const cover = publish.coverYoutube
  if (!cover?.path) throw Object.assign(new Error('还没有 YouTube 缩略图，先生成缩略图'), { status: 400 })
  const abs = join(store.itemDir(itemId), cover.path)
  if (!(await stat(abs).catch(() => null))?.isFile()) {
    throw Object.assign(new Error('YouTube 缩略图文件不见了，重新生成缩略图'), { status: 400 })
  }
  await store.mutate(draft => {
    const target = findItem(draft, itemId)
    const same = target.cover?.path === cover.path
    target.cover = {
      path: cover.path,
      title: cover.headline || cover.title,
      width: cover.width,
      height: cover.height,
      at: cover.at || new Date().toISOString(),
      source: cover.sourceRef || '',
    }
    target.settings = { ...(target.settings ?? {}), coverInVideo: true }
    if (!same) {
      target.log.push({ at: new Date().toISOString(), text: '封面：YouTube 缩略图已设为视频首帧' })
    }
    target.updatedAt = new Date().toISOString()
    return null
  })
  return cover
}

/** 横屏项目开渲前先确保有 YouTube 封面，并把它作为视频第一帧。 */
async function ensureYouTubeVideoCover(store, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const settings = effectiveSettings(state, item)
  if (Number(settings.width) <= Number(settings.height)) return null
  const publish = await store.readPublish(itemId)
  const abs = publish.coverYoutube?.path
    ? join(store.itemDir(itemId), publish.coverYoutube.path)
    : ''
  if (!abs || !(await stat(abs).catch(() => null))?.isFile()) {
    await makeYouTubeCover(store, itemId, {})
  }
  return applyYouTubeCoverAsVideoCover(store, itemId)
}

/** 封面底图候选：分镜图、已定稿参考图、已有成片封面。 */
function coverSourceList(item) {
  const list = []
  let index = 0
  for (const seg of item?.segments ?? []) {
    if (!seg?.imagePath) continue
    index += 1
    list.push({ ref: 'segment:' + seg.id, label: '分镜 ' + index, path: seg.imagePath })
  }
  for (const row of item?.anchors ?? []) {
    const imagePath = row?.approved || row?.candidates?.[0]
    if (!imagePath) continue
    list.push({ ref: 'anchor:' + row.id, label: '参考 ' + String(row.name || '场景'), path: imagePath })
  }
  if (item?.cover?.path) list.push({ ref: item.cover.path, label: '成片封面', path: item.cover.path })
  return list.slice(0, 24)
}

/**
 * 回滚修订时封面大字要不要跟着重画。
 *
 * 标题提案采用后，客户端可能通过单独的 publish/cover 请求把自动封面同步成新标题；
 * 那条操作不在 proposal 里，所以回滚标题时必须按 auto 模式重新对齐封面。
 * 手工改过封面大字的封面不自动跟随标题，避免覆盖用户排版选择。
 */
export function revisionCoverRollback(publish, revision) {
  const cover = publish?.cover
  if (!cover?.path || !revision) return null
  const scope = Array.isArray(revision.scope) ? revision.scope : []
  const before = revision.before ?? {}
  if (scope.includes('coverText')) {
    const title = String(before.coverText ?? '').trim()
    return title ? { title, textSource: 'manual' } : null
  }
  if (scope.includes('title') && cover.textSource !== 'manual') {
    const title = String(before.title ?? '').trim()
    return title ? { title, textSource: 'auto' } : null
  }
  return null
}

/** 生成提案时的旧值快照，只取本次 scope 的字段。 */
function revisionBefore(publish, scope) {
  const variant = publish.variants?.xiaohongshu ?? {}
  const out = {}
  if (scope.includes('title')) out.title = String(variant.title ?? '')
  if (scope.includes('body')) out.body = String(variant.body ?? '')
  if (scope.includes('coverText')) out.coverText = String(publish.cover?.title ?? '')
  return out
}

/** 采用前检查用户有没有在提案生成后又改过这些字段。 */
function revisionMismatch(publish, revision) {
  const variant = publish.variants?.xiaohongshu ?? {}
  const before = revision.before ?? {}
  const hit = []
  if (revision.scope.includes('title') && String(variant.title ?? '') !== String(before.title ?? '')) hit.push('标题')
  if (revision.scope.includes('body') && String(variant.body ?? '') !== String(before.body ?? '')) hit.push('正文')
  if (revision.scope.includes('coverText') && String(publish.cover?.title ?? '') !== String(before.coverText ?? '')) hit.push('封面大字')
  return hit
}

/** 发布封面默认用第一张分镜图，其次定稿参考图，最后才退回已有封面。 */
export function defaultPublishCoverRef(item) {
  const segment = (item.segments ?? []).find(row => row.imagePath)
  if (segment) return 'segment:' + segment.id
  const list = item.anchors ?? []
  // 兜底只挑真的有图的参考图；没图的 anchor 交给后面的已有成片封面，否则必 400
  const anchor = list.find(row => row.approved || row.candidates?.[0])
  if (anchor) return 'anchor:' + anchor.id
  if (item.cover?.path) return item.cover.path
  return ''
}

/**
 * 把封面图做成一小段静帧视频，拼在成片最前面。
 * 平台多数默认取第一帧当封面候选，这样就不用再单独上传一张。
 */
async function renderCoverClip(coverPath, output, { width, height, seconds = 0.8, signal } = {}) {
  const w = Math.round(width / 2) * 2
  const h = Math.round(height / 2) * 2
  await new Promise((resolve, reject) => {
    execFile(FFMPEG, ['-y', '-v', 'error',
      '-loop', '1', '-framerate', '30', '-i', coverPath,
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-t', seconds.toFixed(2),
      '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},format=yuv420p`,
      '-r', '30',
      ...encoderArgsSyncFallback(),
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-shortest', '-movflags', '+faststart', output,
    ], { timeout: 120_000, signal }, err => (err ? reject(err) : resolve()))
  })
  return output
}

/** 拿渲染用的编码参数；这里只做封面，用不到硬件编码的特殊处理。 */
function encoderArgsSyncFallback() {
  try {
    return encoderArgsSync()
  } catch {
    return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21']
  }
}

export async function startRender(store, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const missingAudio = item.segments.filter(row => !row.audioPath)
  const missingImage = item.segments.filter(row => (row.shots ?? []).length
    ? row.shots.some(shot => !shot.imagePath)
    : !row.imagePath)
  if (!item.segments.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  if (missingAudio.length) throw Object.assign(new Error(`还有 ${missingAudio.length} 段没配音，先配音再合成`), { status: 400 })
  if (missingImage.length) throw Object.assign(new Error(`还有 ${missingImage.length} 段没出图，先出图再合成`), { status: 400 })
  const settings = effectiveSettings(state, item)
  // 分母 = 每个镜头 + 拼接 + 可选的字幕压制 + 可选的 BGM 混音
  const total = item.segments.length + 1 + (settings.burnSubtitles ? 1 : 0) + (settings.bgm ? 1 : 0)
  return startTask(itemId, 'render', total, async ({ report, signal }) =>
    runRenderBody(store, itemId, report, signal), { timeoutMs: 45 * 60 * 1000 })
}

/** 最后一步：缺的配音补上，然后直接合成，一次点完。 */
export async function startFinish(store, secrets, itemId) {
  const state = await store.read()
  const item = findItem(state, itemId)
  if (!item.segments.length) throw Object.assign(new Error('还没有分段，先写稿'), { status: 400 })
  const missingImage = item.segments.filter(row => (row.shots ?? []).length
    ? row.shots.some(shot => !shot.imagePath)
    : !row.imagePath)
  if (missingImage.length) {
    throw Object.assign(new Error(`还有 ${missingImage.length} 段没出图，先去「分镜图」出图`), { status: 400 })
  }
  const pending = item.segments.filter(row => !row.audioPath)
  const settings = effectiveSettings(state, item)
  // 分母 = 待配段数 + 每个镜头 + 拼接 + 可选的字幕压制 + 可选的 BGM 混音
  const total = pending.length + item.segments.length + 1 + (settings.burnSubtitles ? 1 : 0) + (settings.bgm ? 1 : 0)
  return startTask(itemId, 'finish', total, async ({ report, signal }) => {
    if (pending.length) {
      report(0, `先配音 ${pending.length} 段…`, total)
      await runVoiceBody(store, secrets, itemId, null, (done, message) => report(done, message, total), signal)
    }
    report(pending.length, '配音就绪，开始合成…', total)
    return runRenderBody(store, itemId, report, signal, pending.length)
  }, { timeoutMs: 60 * 60 * 1000 })
}

async function route(ctx, store, req, res) {
  const url = new URL(req.url || '/', 'http://local')
  const path = url.pathname.replace(/^\/sound-picture-desk\/?/, '')
  const method = req.method || 'GET'

  // 媒体文件：/media/<itemId>/<images|audio|renders|work>/<name>
  if ((method === 'GET' || method === 'HEAD') && path.startsWith('media/')) {
    const rest = path.slice('media/'.length)
    const parts = rest.split('/')
    if (parts.length < 3) return json(res, 404, { error: '路径不完整' })
    const [itemId, dir, ...nameParts] = parts
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(itemId) || !MEDIA_DIRS.has(dir)) return json(res, 404, { error: '路径无效' })
    // 客户端是逐段 encodeURIComponent 的：先解码再校验，中文文件名才能对上
    const name = decodeMediaName(nameParts)
    if (!name) return json(res, 404, { error: '路径无效' })
    const file = normalize(join(store.itemDir(itemId), dir, name))
    const base = normalize(store.itemDir(itemId))
    if (!file.startsWith(`${base}${sep}`)) return json(res, 404, { error: '路径无效' })
    return sendFile(req, res, file)
  }

  // 背景音乐试听：/bgm/<文件名>，只允许 assets/bgm 下的裸文件名
  if ((method === 'GET' || method === 'HEAD') && path.startsWith('bgm/')) {
    let name = ''
    try {
      name = decodeURIComponent(path.slice('bgm/'.length))
    } catch {
      return json(res, 404, { error: '文件名无效' })
    }
    const file = bgmPath(name)
    if (!file) return json(res, 404, { error: '文件名无效' })
    return sendFile(req, res, file)
  }

  // 风格板预览：/style-sheet/<style>.png，只认已知画风
  if ((method === 'GET' || method === 'HEAD') && path.startsWith('style-sheet/')) {
    let style = ''
    try {
      style = decodeURIComponent(path.slice('style-sheet/'.length)).replace(/\.png$/i, '')
    } catch {
      return json(res, 404, { error: '画风无效' })
    }
    const file = styleSheetPath(style)
    if (!file || !existsSync(file)) return json(res, 404, { error: '还没有风格板' })
    return sendFile(req, res, file)
  }

  if (method === 'GET') {
    if (path === 'state') {
      const state = await store.read()
      const settings = settingsFor(state)
      const secrets = await store.readSecrets()
      const model = modelInfo(ctx)
      return json(res, 200, {
        items: state.items.filter(item => !item.deletedAt).map(itemView),
        series: state.series ?? [],
        groups: state.groups ?? [],
        stories: state.stories ?? [],
        settings: publicSettings(settings),
        secrets: {
          ttsKey: Boolean(secrets.ttsKey),
          imageKey: Boolean(secrets.imageKey),
          coverImageKey: Boolean(secrets.coverImageKey),
        },
        voices: TTS_VOICES,
        // 两套声线都带上，前端按当前服务商和项目语言切换
        minimaxVoices: voicesFor('minimax'),
        mimoVoices: voicesFor('mimo'),
        minimaxVoicesEn: voicesFor('minimax', 'en'),
        mimoVoicesEn: voicesFor('mimo', 'en'),
        styles: Object.entries(VISUAL_STYLES).map(([id, row]) => ({ id, label: row.label, styleBoard: Boolean(row.lock) })),
        styleSheets: await listStyleSheets(),
        tones: Object.entries(TONES).map(([id, row]) => ({ id, label: row.label })),
        stages: STAGES.map(id => ({ id, label: STAGE_LABEL[id] })),
        structures: structureList(),
        imagePresets: IMAGE_PRESETS,
        ttsPresets: TTS_PRESETS,
        engines: await listEngines(ctx),
        encoder: await encoderInfo(),
        trashCount: (state.items ?? []).filter(item => item.deletedAt).length,
        trashDays: trashDays(state),
        cpuCores: cpus()?.length || 0,
        autoWorkers: autoRenderWorkers(),
        maxWorkers: maxParallelSessions(),
        chat: (state.chat ?? []).slice(-60),
        model: model ? { provider: model.provider, model: model.model } : null,
        home: dshHome(),
        bgmFiles: await listBgmFiles(),
        bgmDir: bgmDir(),
      })
    }
    if (path === 'progress') {
      return json(res, 200, { task: publicTask(url.searchParams.get('id') ?? '') })
    }
    if (path === 'probe') {
      // 整体自检：按当前已保存的设置，两条通道各真打一次
      const state = await store.read()
      const settings = settingsFor(state)
      const secrets = await store.readSecrets()
      const [image, tts] = await Promise.all([
        testImageChannel({
          endpoint: settings.imageEndpoint,
          model: settings.imageModel,
          key: secrets.imageKey,
        }),
        testTtsChannel({
          endpoint: settings.ttsEndpoint,
          model: settings.ttsModel,
          key: secrets.ttsKey,
          voice: settings.voice,
          provider: settings.ttsProvider,
          groupId: settings.ttsGroupId,
        }),
      ])
      return json(res, 200, { image, tts, ffmpeg: await probeFfmpeg() })
    }
    if (path === 'checks') {
      // 稿子体检：只读、不调模型。命令行（scripts/check.js）走同一套判据。
      const state = await store.read()
      const item = findItem(state, url.searchParams.get('id') ?? '')
      return json(res, 200, runChecks(item, effectiveSettings(state, item)))
    }
    if (path === 'engines') {
      // 把 DSH 里已接的提供方列出来，给可能的模型选择用
      const llm = ctx.get('llm')
      const providers = llm ? await llm.listProviders() : []
      const settled = await Promise.allSettled(providers.map(async p => ({
        provider: p.id,
        name: p.name,
        models: (await llm.listModels(p.id)).map(m => ({ id: m.id, name: m.name || m.id })),
      })))
      return json(res, 200, { providers: settled.filter(r => r.status === 'fulfilled').map(r => r.value).filter(p => p.models.length) })
    }
    return json(res, 404, { error: '接口不存在' })
  }

  if (method !== 'POST') return json(res, 405, { error: '不支持的方法' })

  // 所有写操作都拒绝跨站请求
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin' && site !== 'none') return json(res, 403, { error: '拒绝跨站请求' })

  const body = await readJson(req)
  switch (path) {
    case 'export': {
      // 导出成片到用户指定的目录，文件名用项目标题
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      // 渲染任务会原地重写成片：任务期间导出可能拿到上一版甚至写了一半的文件
      const conflict = busyConflictError(id, '这个项目正在生成，等任务结束再导出')
      if (conflict) throw conflict
      if (!item.render?.path) throw Object.assign(new Error('还没有成片，先合成'), { status: 400 })
      const dir = String(body.dir ?? '').trim() || join(homedir(), 'Downloads')
      await mkdir(dir, { recursive: true })
      const safeName = String(item.title || id).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) || id
      // 同名不静默覆盖：跨项目同标题或重复导出时自动加 (2)、(3)…
      let baseName = safeName
      let videoOut = join(dir, `${baseName}.mp4`)
      let srtOut = item.render.srtPath ? join(dir, `${baseName}.srt`) : null
      for (let n = 2; ; n += 1) {
        const videoExists = await stat(videoOut).then(() => true, () => false)
        const srtExists = srtOut ? await stat(srtOut).then(() => true, () => false) : false
        if (!videoExists && !srtExists) break
        baseName = `${safeName} (${n})`
        videoOut = join(dir, `${baseName}.mp4`)
        srtOut = item.render.srtPath ? join(dir, `${baseName}.srt`) : null
      }
      // 先落 .part 再改名：导出中途失败不会留下半截成片
      const videoPart = `${videoOut}.part`
      await copyFile(join(store.itemDir(id), item.render.path), videoPart)
      await rename(videoPart, videoOut)
      let srtSaved = null
      if (srtOut) {
        const srtPart = `${srtOut}.part`
        try {
          await copyFile(join(store.itemDir(id), item.render.srtPath), srtPart)
          await rename(srtPart, srtOut)
          srtSaved = srtOut
        } catch {
          await rm(srtPart, { force: true }).catch(() => {})
        }
      }
      return json(res, 200, { video: videoOut, srt: srtSaved, dir })
    }
    case 'voice-sample-one': {
      // 按需合成一个音色：用户点哪个听哪个，不必先等九个全出来
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const voice = String(body.voice ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      const settings = effectiveSettings(state, item)
      if (!String(voice).trim()) throw Object.assign(new Error('没有这个音色'), { status: 400 })
      const language = item.language === 'en' ? 'en' : 'zh'
      const secrets = await store.readSecrets()
      if (!secrets.ttsKey) throw Object.assign(new Error('还没有配置音频密钥'), { status: 400 })
      const dirs = await store.ensureItemDirs(id)
      await mkdir(join(dirs.base, 'samples'), { recursive: true })
      const fallback = language === 'en'
        ? 'This is a short sample of the narrator reading English narration for a history documentary.'
        : '话说这一桩旧事，得从头讲起，藏着一桩没人愿意提的往事。'
      const sample = String(item.segments[0]?.text || fallback).slice(0, FIFTEEN_SECONDS_CHARS)
      const buffer = await synthesize({
        endpoint: settings.ttsEndpoint,
        model: settings.ttsModel,
        key: secrets.ttsKey,
        voice,
        text: sample,
        language,
        provider: settings.ttsProvider,
        groupId: settings.ttsGroupId,
      })
      const rel = `samples/voice-${voice.replace(/[^\w\u4e00-\u9fa5-]/g, '_')}.mp3`
      await writeFile(join(dirs.base, rel), buffer)
      await store.mutate(draft => {
        const target = findItem(draft, id)
        target.samples = target.samples ?? {}
        target.samples.voice = { ...(target.samples.voice ?? {}), [voice]: rel }
        return null
      })
      return json(res, 200, { voice, path: rel })
    }
    case 'anchors/extract': {
      // 提取要调模型，慢通道常常超过浏览器 60 秒的请求上限。别同步等：
      // 起后台任务，界面靠 /state 轮询进度，也才有「停止」可用。
      const id = String(body.id ?? '')
      startTask(id, 'anchor-extract', 1, async ({ report, signal }) =>
        extractAnchors(ctx, store, id, { signal, report }), { timeoutMs: 5 * 60 * 1000 })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'anchors/draw': {
      const secrets = await store.readSecrets()
      await drawAnchor(store, secrets, String(body.id ?? ''), String(body.anchorId ?? ''), body.instruction)
      return json(res, 200, { task: publicTask(String(body.id ?? '')) })
    }
    case 'shots/preview': {
      // 整篇切镜，纯文本：先看切出来雷不雷同，再决定要不要花出图的钱
      const id = String(body.id ?? '')
      startTask(id, 'shots-preview', 1, async ({ report, signal }) => {
        report(0, '正在切镜头…')
        const summary = await previewShots(ctx, store, id, body.missingOnly === true, signal, report)
        report(1, `切完：${summary.segments} 段 → ${summary.shots} 镜`)
        return summary
      })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'image/candidates': {
      // 同一段一次出几张候选，用户挑一张定稿
      const id = String(body.id ?? '')
      const segId = String(body.segId ?? '')
      if (!segId) throw Object.assign(new Error('缺少分段 id'), { status: 400 })
      // startImageCandidates 自己会起任务：外面再套一层 startTask 会立刻撞上「正在跑任务」的 409
      await startImageCandidates(store, secrets, id, segId, body.count)
      return json(res, 200, { task: publicTask(id) })
    }
    case 'image/pick': {
      // 从候选里定一张：复制成正式图，写回该段
      const id = String(body.id ?? '')
      const segId = String(body.segId ?? '')
      const from = String(body.path ?? '').replace(/^\/+/, '')
      if (!segId || !from.startsWith('candidates/')) {
        throw Object.assign(new Error('参数不对：需要 segId 与 candidates/ 下的路径'), { status: 400 })
      }
      // 候选都是 candidates/ 下的裸文件名；拒绝 ../、子目录和反斜杠，防止读到项目外任意文件
      const name = from.slice('candidates/'.length)
      if (!name || name !== basename(name) || name === '.' || name === '..'
        || name.includes('\\') || name.includes('\0')) {
        throw Object.assign(new Error('候选路径无效'), { status: 400 })
      }
      // 出图任务正在写同一批 images/sXXX.png，pick 必须排在任务之外
      assertNotBusy(id)
      findItem(await store.read(), id)
      const dirs = await store.ensureItemDirs(id)
      const source = join(dirs.base, 'candidates', name)
      const info = await stat(source).catch(() => null)
      if (!info?.isFile()) throw Object.assign(new Error('候选文件不存在'), { status: 400 })
      const { state } = await store.mutate(async draft => {
        // 前面的 assertNotBusy 到拿锁之间可能被 startTask 插进来，锁内再复核一次
        const conflict = busyConflictError(id, '项目正在跑任务，等结束再定这张图；卡住就点「停止」')
        if (conflict) throw conflict
        const target = findItem(draft, id)
        const seg = (target.segments ?? []).find(row => row.id === segId)
        if (!seg) throw Object.assign(new Error('找不到这一段'), { status: 404 })
        const buffer = await readFile(source)
        const outName = imageNameFor(seg, null)
        // 先写临时文件再改名，避免任务写同名图时读到半张图
        const tmpName = join(dirs.images, outName + '.part')
        await writeFile(tmpName, buffer)
        await rename(tmpName, join(dirs.images, outName))
        seg.imagePath = `images/${outName}`
        seg.imageAt = Date.now()
        seg.imageSize = ''
        seg.imageLocked = false
        seg.error = null
        target.render = null
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(state, id)) })
    }
    case 'shots/plan': {
      // 一句一镜：按句切分并给每句写画面提示词（不出图）
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      const only = Array.isArray(body.only) ? body.only.map(String) : []
      const total = Math.max(1, item.segments.length)
      startTask(id, 'shots-plan', total, async ({ report, signal }) => {
        report(0, '正在按句切分…', total)
        const summary = await planSentenceShots(ctx, store, id, { onlyIds: only, force: body.force === true, signal, report })
        if (summary.incomplete) {
          throw new Error(`切句未完成：已保存 ${summary.saved} 段，还缺 ${summary.incomplete} 句（第 ${summary.missingSegs} 段）。充值或换模型后点「补切缺提示词」继续`)
        }
        report(total, `切完：${summary.segments} 段 → ${summary.shots} 句`, Math.max(1, summary.segments))
        return summary
      }, { timeoutMs: 30 * 60 * 1000 })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'shot/prompt': {
      // 只重写这一句的画面描述；不占用出图任务锁，但同一项目有任务在跑时先拒绝
      const id = String(body.id ?? '')
      const segId = String(body.segId ?? '')
      const shotId = String(body.shotId ?? '')
      if (!segId || !shotId) throw Object.assign(new Error('缺少分段或句子 id'), { status: 400 })
      assertNotBusy(id)
      const result = await rewriteShotPrompt(ctx, store, id, segId, shotId)
      return json(res, 200, result)
    }
    case 'image/shot': {
      const secrets = await store.readSecrets()
      const id = String(body.id ?? '')
      const segId = String(body.segId ?? '')
      const shotId = String(body.shotId ?? '')
      if (!segId || !shotId) throw Object.assign(new Error('缺少分段或句子 id'), { status: 400 })
      await startOneShot(
        store, secrets, id, segId, shotId,
        typeof body.note === 'string' ? body.note : '',
        typeof body.prompt === 'string' ? body.prompt : '',
      )
      return json(res, 200, { task: publicTask(id) })
    }
    case 'shots/apply': {
      // 把分镜预览写回各段：一段一图，所以每段取一个镜头（默认第一个非沿用镜）。
      // picks 允许按段指定用第几个：{ "3": 1 } 表示第 4 段用它的第 2 个镜头。
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const picks = body.picks && typeof body.picks === 'object' ? body.picks : {}
      let applied = 0
      let skipped = 0
      const { state } = await store.mutate(draft => {
        const target = findItem(draft, id)
        const rows = Array.isArray(target.shotPreview?.rows) ? target.shotPreview.rows : []
        if (!rows.length) throw Object.assign(new Error('还没有分镜预览，先切一遍镜头'), { status: 400 })
        for (const row of rows) {
          const seg = (target.segments ?? []).find(item => item.idx === row.segIdx)
          if (!seg) continue
          const picked = Number(picks[row.segIdx])
          const shot = (Number.isInteger(picked) ? row.shots?.[picked] : null)
            ?? (row.shots ?? []).find(one => !one.reuse)
            ?? row.shots?.[0]
          const prompt = String(shot?.prompt || shot?.desc || '').trim()
          if (!prompt) { skipped += 1; continue }
          if (prompt === seg.imagePrompt) continue
          seg.imagePrompt = prompt
          // 提示词变了，旧图对不上，作废；锁也一并解除，否则新词永远出不了图
          seg.imagePath = null
          seg.imageAt = null
          seg.imageLocked = false
          applied += 1
        }
        if (!applied) {
          if (skipped) throw Object.assign(new Error('预览里没有可用的镜头'), { status: 400 })
          throw Object.assign(new Error('画面描述和现在一致，没有需要改的段'), { status: 400 })
        }
        target.render = null
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(state, id)), applied, skipped })
    }
    case 'shots/try': {
      // 验证「一句一景」用：切一段 + 真画三张，结果不落正式字段
      const secrets = await store.readSecrets()
      const id = String(body.id ?? '')
      const segIdx = Math.max(0, Math.min(199, Number(body.segIdx) || 0))
      startTask(id, 'shots-try', 1, async ({ report, signal }) => {
        report(0, '正在切镜头并出图…')
        const drawn = await tryShots(ctx, store, secrets, id, segIdx, signal)
        report(1, '试切完成')
        return { shots: drawn.length }
      })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'anchors/draw-all': {
      const secrets = await store.readSecrets()
      const id = String(body.id ?? '')
      await drawAllAnchors(store, secrets, id, body.redraw === true)
      return json(res, 200, { task: publicTask(id) })
    }
    case 'anchors/approve': {
      // 定稿：记下选中的那张，同时把它绑定的描述固化
      const id = String(body.id ?? '')
      const anchorId = String(body.anchorId ?? '')
      const candidate = String(body.candidate ?? '')
      assertNotBusy(id)
      const { state } = await store.mutate(draft => {
        const row = findItem(draft, id)
        const hit = (row.anchors ?? []).find(a => a.id === anchorId)
        if (!hit) throw Object.assign(new Error('找不到这个参考条目'), { status: 404 })
        // 只能从这条已生成的候选里选：approved 会被封面渲染当文件路径用，不能收任意值
        if (candidate && !(hit.candidates ?? []).includes(candidate)) {
          throw Object.assign(new Error('只能选这个参考条目已生成的候选图'), { status: 400 })
        }
        hit.approved = candidate || (hit.candidates ?? []).slice(-1)[0] || null
        hit.at = new Date().toISOString()
        return null
      })
      return json(res, 200, { anchors: findItem(state, id).anchors ?? [] })
    }
    case 'anchors/remove': {
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const { state } = await store.mutate(draft => {
        const row = findItem(draft, id)
        row.anchors = (row.anchors ?? []).filter(a => a.id !== String(body.anchorId ?? ''))
        return null
      })
      return json(res, 200, { anchors: findItem(state, id).anchors ?? [] })
    }
    case 'anchors/add': {
      // 人为添加一条参考：只写描述（画候选图），或直接传一张真照片作为定稿参考
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const name = String(body.name ?? '').trim().slice(0, 30)
      if (!name) throw Object.assign(new Error('参考条目要有名字'), { status: 400 })
      const desc = String(body.desc ?? '').trim().slice(0, 600)
      const kind = body.kind === 'scene' ? 'scene' : 'person'
      const keywords = (Array.isArray(body.keywords) ? body.keywords : String(body.keywords ?? '').split(/[,，、\s]+/))
        .map(word => String(word ?? '').trim()).filter(Boolean).slice(0, 12)
      // 先确认项目存在，避免不存在的 id 先建空目录/写文件再 404
      findItem(await store.read(), id)
      const dirs = await store.ensureItemDirs(id)
      let approved = null
      if (typeof body.image === 'string' && body.image) {
        const match = /^data:image\/(?:png|jpe?g|webp|gif);base64,([\s\S]+)$/i.exec(body.image)
        if (!match) throw Object.assign(new Error('上传的图片格式不对，只收图片文件'), { status: 400 })
        const buffer = Buffer.from(match[1], 'base64')
        if (!buffer.length) throw Object.assign(new Error('上传的图片是空的'), { status: 400 })
        if (buffer.length > 8 * 1024 * 1024) throw Object.assign(new Error('图片太大，上限 8MB'), { status: 400 })
        await mkdir(join(dirs.base, 'anchors'), { recursive: true })
        const norm = await normalizeImageBuffer(buffer, dirs, 0, 0)
        const rel = `anchors/manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.png`
        await writeFile(join(dirs.base, rel), norm.buffer)
        approved = rel
      }
      const { state } = await store.mutate(draft => {
        const row = findItem(draft, id)
        row.anchors = row.anchors ?? []
        row.anchors.push({
          id: newId('anc'),
          name,
          kind,
          desc,
          keywords,
          candidates: approved ? [approved] : [],
          approved,
          source: approved ? 'upload' : 'manual',
          at: new Date().toISOString(),
        })
        return null
      })
      return json(res, 200, { anchors: findItem(state, id).anchors ?? [] })
    }
    case 'anchors/save': {
      // 直接改名字/描述/匹配词
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const { state } = await store.mutate(draft => {
        const row = findItem(draft, id)
        const hit = (row.anchors ?? []).find(a => a.id === String(body.anchorId ?? ''))
        if (hit) {
          if (typeof body.name === 'string' && body.name.trim()) hit.name = body.name.trim().slice(0, 30)
          if (typeof body.desc === 'string' && body.desc.trim()) hit.desc = body.desc.trim().slice(0, 600)
          if (Array.isArray(body.keywords) || typeof body.keywords === 'string') {
            hit.keywords = (Array.isArray(body.keywords) ? body.keywords : String(body.keywords).split(/[,，、\s]+/))
              .map(word => String(word ?? '').trim()).filter(Boolean).slice(0, 12)
          }
        }
        return null
      })
      return json(res, 200, { anchors: findItem(state, id).anchors ?? [] })
    }
    case 'reference-inspect': {
      return json(res, 200, await inspectReference(String(body.url ?? '')))
    }
    case 'item-raw': {
      // 原始材料可能有 20 万字，不能塞进每 1.5 秒轮询的 /state，单独按项目拉一次
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      return json(res, 200, { rawText: item.rawText ?? '' })
    }
    case 'item-info': {
      // 选题页要能改题材与材料，否则「选题」这一页只是个摆设
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const { state } = await store.mutate(draft => {
        const target = findItem(draft, id)
        if (typeof body.topic === 'string' && body.topic.trim()) target.topic = body.topic.trim().slice(0, 200)
        if (typeof body.rawText === 'string') target.rawText = body.rawText.slice(0, 200_000)
        if (Number(body.targetMinutes)) target.targetMinutes = Math.max(1, Math.min(30, Number(body.targetMinutes)))
        if (typeof body.title === 'string' && body.title.trim()) target.title = body.title.trim().slice(0, 60)
        if (Array.isArray(body.references)) target.references = body.references.slice(0, 12)
        if (body.model === null) target.model = null
        else if (body.model && typeof body.model.provider === 'string' && typeof body.model.model === 'string') {
          target.model = { provider: body.model.provider, model: body.model.model }
        }
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(state, id)) })
    }
    case 'item-settings': {
      // 只存创作相关的那几项，连接类配置仍走全局设置
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const patch = body.settings && typeof body.settings === 'object' ? body.settings : {}
      const allowed = ['visualStyle', 'voice', 'tone', 'ttsSpeed', 'width', 'height', 'segmentSeconds', 'imageWidth', 'imageHeight', 'anchorRefs', 'styleSheet', 'kenBurns', 'burnSubtitles', 'normalizeAudio', 'motion', 'grade', 'transition', 'intro', 'endCard', 'renderWorkers', 'coverInVideo', 'shotMode', 'shotMaxSeconds', 'character', 'appearance', 'format', 'bgm', 'bgmVolume', 'bgmDuck']
      const clean = {}
      // 结构可以直接改：选题页与稿子页都靠它决定「编年」还是「论点」，不用重建项目
      if (typeof patch.structure === 'string' && STRUCTURES[patch.structure]) clean.structure = patch.structure
      for (const key of allowed) {
        if (!(key in patch)) continue
        if (typeof DEFAULT_SETTINGS[key] === 'number') {
          const n = clampNumberSetting(key, patch[key])
          if (n !== null) clean[key] = n
        } else if (typeof DEFAULT_SETTINGS[key] === 'boolean') {
          clean[key] = Boolean(patch[key])
        } else if (typeof patch[key] === 'string') {
          // 角色锁/外观锁可能是一整段设定，给到 600/300 字；其余短字段维持 100
          const value = patch[key].slice(0, key === 'character' ? 600 : key === 'appearance' ? 300 : 100)
          clean[key] = key === 'format' ? (value === 'long' ? 'long' : 'short') : value
        }
      }
      const { state } = await store.mutate(draft => {
        const target = findItem(draft, id)
        target.settings = { ...(target.settings ?? {}), ...clean }
        // 装配参数变了，旧成片就不代表当前设置，阶段回退到「分镜图」
        if (Object.keys(clean).some(key => RENDER_SETTING_KEYS.has(key))) target.render = null
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(state, id)) })
    }
    case 'style-samples': {
      const secrets = await store.readSecrets()
      await startStyleSamples(store, secrets, String(body.id ?? ''))
      return json(res, 200, { task: publicTask(String(body.id ?? '')) })
    }
    case 'voice-samples': {
      const secrets = await store.readSecrets()
      await startVoiceSamples(store, secrets, String(body.id ?? ''))
      return json(res, 200, { task: publicTask(String(body.id ?? '')) })
    }
    case 'chat': {
      const itemId = typeof body.itemId === 'string' ? body.itemId : undefined
      if (itemId) assertNotBusy(itemId)
      const result = await chatTurn(ctx, store, {
        itemId,
        message: body.message,
      })
      return json(res, 200, result)
    }
    case 'chat/clear': {
      const { state } = await store.mutate(draft => { draft.chat = []; return null })
      return json(res, 200, { chat: state.chat ?? [] })
    }
    case 'test': {
      // 检测用的是表单里当前的值，用户可以先测再存
      const state = await store.read()
      const settings = settingsFor(state)
      const secrets = await store.readSecrets()
      const target = String(body.target ?? '')
      if (target === 'image') {
        const result = await testImageChannel({
          endpoint: String(body.endpoint ?? settings.imageEndpoint),
          model: String(body.model ?? settings.imageModel),
          // 表单里没填新 key 就用已存的
          key: String(body.key ?? '').trim() || secrets.imageKey,
        })
        return json(res, 200, result)
      }
      if (target === 'cover') {
        const result = await testImageChannel({
          endpoint: String(body.endpoint ?? settings.coverImageEndpoint),
          model: String(body.model ?? settings.coverImageModel),
          key: String(body.key ?? '').trim() || secrets.coverImageKey,
        })
        return json(res, 200, result)
      }
      if (target === 'tts') {
        const result = await testTtsChannel({
          endpoint: String(body.endpoint ?? settings.ttsEndpoint),
          model: String(body.model ?? settings.ttsModel),
          key: String(body.key ?? '').trim() || secrets.ttsKey,
          voice: String(body.voice ?? settings.voice),
          provider: String(body.provider ?? settings.ttsProvider ?? 'mimo'),
          groupId: String(body.groupId ?? settings.ttsGroupId ?? ''),
        })
        return json(res, 200, result)
      }
      return json(res, 400, { ok: false, detail: 'target 只能是 image、cover 或 tts' })
    }
    case 'topic/suggest': {
      // 按题目估一个合适时长，用户再改。只给建议，不替他定
      const topic = String(body.topic ?? '').trim().slice(0, 120)
      if (topic.length < 2) return json(res, 400, { error: '题目太短' })
      const { text } = await callModel(ctx, {
        maxTokens: 500,
        signal: AbortSignal.timeout(40_000),
        system: `你在给一条竖屏历史科普旁白估时长。按题目信息量判断能撑多久，不要往长了估。

判据：
- 单个人物、单个事件（一场政变、一次刺杀、一顿酒）：6 到 10 分钟
- 一场战争、一项制度的演变、一个朝代的崩解：10 到 15 分钟
- 跨朝代、跨国、通史级题目：15 到 25 分钟
- 纯概念解释、单一现象追问：4 到 7 分钟
- 题目本身很窄（某个细节、某件器物）：4 到 6 分钟

只输出 JSON，不要别的文字：
{"minutes":8,"reason":"一句话说清为什么是这个长度，20 字以内"}`,
        user: `题目：${topic}`,
      })
      const parsed = extractJson(text)
      const minutes = Math.max(2, Math.min(30, Math.round(Number(parsed?.minutes) || 5)))
      return json(res, 200, { minutes, reason: String(parsed?.reason ?? '').slice(0, 80) })
    }
    case 'ideas': {
      // 选题池：list / add / update / remove 四个动作，数据跟着 state.json 走
      const op = String(body.op ?? 'list')
      if (op === 'list') {
        const state = await store.read()
        return json(res, 200, { ideas: state.ideas ?? [] })
      }
      if (op === 'generate') {
        // 按「时代 · 领域」补空位：把池子里已有的标题一起交给模型，让它避开
        const region = String(body.region ?? '').trim().slice(0, 20)
        const era = String(body.era ?? '').trim().slice(0, 20)
        const field = String(body.field ?? '').trim().slice(0, 20)
        // 钩子可多选，用 / 连接存；最多 4 个，再多模型也嚼不烂
        const hookRaw = String(body.hook ?? '').trim().slice(0, 80)
        const hooks = hookRaw.split('/').map(s => s.trim()).filter(Boolean).slice(0, 4)
        const hook = hooks.join('/') || '不限'
        // 一次要几条：3 到 12 之间，默认 5。token 预算跟着条数走，免得 10 条被截断
        const count = Math.max(1, Math.min(12, Number(body.count) || 5))
        // 长解说一次只要 1–4 条：每条自带章节骨架，token 比短选题重得多
        const longMode = body.mode === 'long'
        const seriesMode = body.mode === 'series'
        const askCount = longMode ? Math.max(1, Math.min(4, count)) : count
        const structure = String(body.structure ?? '').trim().slice(0, 30)
        const references = (Array.isArray(body.references) ? body.references : [])
          .map(ref => String(ref ?? '').trim().slice(0, 300))
          .filter(Boolean)
          .slice(0, 3)
        const language = body.language === 'en' ? 'en' : 'zh'
        if (!region && !era && !field) return json(res, 400, { error: '先选一个范围' })
        const state = await store.read()
        const taken = (state.ideas ?? []).map(row => row.title).filter(Boolean).slice(0, 80)
        if (seriesMode) {
          const { text } = await callModel(ctx, {
            maxTokens: 16_000,
            signal: AbortSignal.timeout(300_000),
            system: SERIES_SYSTEM,
            user: buildSeriesPrompt({ region, era, field, structure, references, taken, language }),
          })
          const series = normalizeSeriesCandidate(extractJson(text))
          if (!series) return json(res, 502, { error: '模型没给出可用的系列，再试一次' })
          return json(res, 200, { series, region, era, field, structure, mode: 'series', language })
        }
        const { text } = await callModel(ctx, {
          maxTokens: longMode ? 16_000 : Math.min(12_000, 800 + askCount * 360),
          signal: AbortSignal.timeout(longMode ? 300_000 : 180_000),
          system: longMode ? LONG_IDEA_SYSTEM : IDEA_SYSTEM,
          user: longMode
            ? buildLongIdeaPrompt({ region, era, field, structure, references, taken, count: askCount, language })
            : buildIdeaPrompt({ region, era, field, hooks, taken, count: askCount, language }),
        })
        const candidates = longMode
          ? normalizeLongIdeaCandidates(extractJson(text), askCount)
          : normalizeIdeaCandidates(extractJson(text), askCount)
        if (!candidates.length) return json(res, 502, { error: '模型没给出可用的选题，再试一次' })
        return json(res, 200, { candidates, region, era, field, hook, structure, count, language, mode: longMode ? 'long' : 'short' })
      }
      if (op === 'add') {
        const parsed = normalizeNewIdea(body)
        if (parsed.error) return json(res, 400, { error: parsed.error })
        const idea = {
          ...parsed.idea,
          id: newId('idea'),
          status: 'new',
          at: new Date().toISOString(),
          usedBy: null,
        }
        const { state } = await store.mutate(draft => {
          draft.ideas = Array.isArray(draft.ideas) ? draft.ideas : []
          draft.ideas.unshift(idea)
          return null
        })
        return json(res, 200, { idea, ideas: state.ideas })
      }
      if (op === 'add-series') {
        const raw = body.series && typeof body.series === 'object' ? body.series : null
        const series = raw ? normalizeSeriesCandidate({ series: raw }) : null
        if (!series) return json(res, 400, { error: '系列没有可用的分集' })
        const language = body.language === 'en' ? 'en' : 'zh'
        const now = new Date().toISOString()
        const ideas = series.episodes.map(ep => {
          const parsed = normalizeNewIdea({
            ...ep,
            format: 'long',
            language,
            region: body.region,
            era: body.era,
            field: body.field,
            seriesName: series.name,
            seriesFormat: series.format,
            seriesMotif: series.motif,
          })
          if (parsed.error) return null
          return { ...parsed.idea, id: newId('idea'), status: 'new', at: now, usedBy: null }
        }).filter(Boolean)
        if (!ideas.length) return json(res, 400, { error: '系列没有可用的分集' })
        const { state } = await store.mutate(draft => {
          draft.ideas = Array.isArray(draft.ideas) ? draft.ideas : []
          draft.ideas.unshift(...ideas)
          return null
        })
        return json(res, 200, { ideas: state.ideas, added: ideas.length })
      }
      if (op === 'update') {
        const id = String(body.id ?? '')
        const patch = body.patch && typeof body.patch === 'object' ? body.patch : {}
        const { state } = await store.mutate(draft => {
          const hit = (draft.ideas ?? []).find(row => row.id === id)
          if (!hit) throw Object.assign(new Error('找不到这条选题'), { status: 404 })
          if (typeof patch.title === 'string' && patch.title.trim()) hit.title = patch.title.trim().slice(0, 120)
          if (typeof patch.angle === 'string') hit.angle = patch.angle.trim().slice(0, 300)
          if (typeof patch.source === 'string') hit.source = patch.source.trim().slice(0, 300)
          if (typeof patch.region === 'string') hit.region = patch.region.trim().slice(0, 20)
          if (typeof patch.era === 'string') hit.era = patch.era.trim().slice(0, 20)
          if (typeof patch.field === 'string') hit.field = patch.field.trim().slice(0, 20)
          if (typeof patch.hook === 'string') hit.hook = patch.hook.trim().slice(0, 20)
          if (typeof patch.status === 'string' && ['new', 'used', 'parked'].includes(patch.status)) hit.status = patch.status
          return null
        })
        return json(res, 200, { ideas: state.ideas })
      }
      if (op === 'remove') {
        const id = String(body.id ?? '')
        const { state } = await store.mutate(draft => {
          draft.ideas = (draft.ideas ?? []).filter(row => row.id !== id)
          return null
        })
        return json(res, 200, { ideas: state.ideas })
      }
      return json(res, 400, { error: `不认识的选题操作：${op}` })
    }
    case 'story': {
      const op = String(body.op ?? 'list')
      if (op === 'list') {
        const state = await store.read()
        const stories = state.stories ?? []
        // 四平台状态一次算齐：主页每行都要显示，前端不再自己拼文案
        const states = {}
        for (const story of stories) {
          states[story.id] = await storyPlatformStates(store, state, story)
        }
        return json(res, 200, { stories, groups: state.groups ?? [], states })
      }
      if (op === 'view') {
        const id = String(body.id ?? '')
        const state = await store.read()
        return json(res, 200, { story: await storyView(store, state, id) })
      }
      if (op === 'approve' || op === 'unapprove') {
        const id = String(body.id ?? '')
        const state = await store.read()
        const story = (state.stories ?? []).find(row => row.id === id)
        if (!story) throw Object.assign(new Error('找不到这个故事'), { status: 404 })
        const master = findItem(state, story.masterId)
        if (op === 'unapprove') {
          const { state: next } = await store.mutate(draft => {
            const hit = (draft.stories ?? []).find(row => row.id === id)
            if (!hit) throw Object.assign(new Error('找不到这个故事'), { status: 404 })
            hit.approvedAt = ''
            hit.updatedAt = new Date().toISOString()
            return hit
          })
          return json(res, 200, { story: next.stories.find(row => row.id === id) })
        }
        // 过审前跑一遍判据：不合格就报清楚缺什么，不让人凭感觉点通过
        const review = masterReviewState(master, { checks: runChecks(master, effectiveSettings(state, master)) })
        if (!review.ok) {
          return json(res, 409, {
            error: '母版还没到能派生的状态',
            review,
          })
        }
        const { state: next } = await store.mutate(draft => {
          const hit = (draft.stories ?? []).find(row => row.id === id)
          if (!hit) throw Object.assign(new Error('找不到这个故事'), { status: 404 })
          hit.approvedAt = new Date().toISOString()
          hit.updatedAt = new Date().toISOString()
          return hit
        })
        return json(res, 200, { story: next.stories.find(row => row.id === id), review })
      }
      if (op === 'derive') {
        const id = String(body.id ?? '')
        const platform = String(body.platform ?? 'xiaohongshu')
        const state = await store.read()
        const story = (state.stories ?? []).find(row => row.id === id)
        if (!story) throw Object.assign(new Error('找不到这个故事'), { status: 404 })
        if (!story.approvedAt) throw Object.assign(new Error('母版还没过审，先审一遍再派生'), { status: 409 })
        // B站是母版直出，没有「派生」这条路；中文母版再走一次 startDerive 必撞
        // 「目标语言和源项目相同」的 400，给句人话直接挡住
        if (platform === 'bilibili') {
          throw Object.assign(new Error('B站是母版直出，不用派生'), { status: 409 })
        }
        // 平台卡上「有版本就不给派生按钮」，这里同样要拦：重开会按全部章节再切一遍，
        // 同 storyId / 同平台的变体翻倍，states 从「2 集」变「4 集」还要重新渲染一遍
        const variantPlatform = platform === 'youtube' ? 'youtube' : 'xiaohongshu'
        const already = (state.items ?? []).some(row => !row.deletedAt
          && row.storyId === story.id
          && row.id !== story.masterId
          && (row.variantPlatform ?? '') === variantPlatform)
        if (already) throw Object.assign(new Error('这个平台已经派生过了，从平台卡打开它的版本'), { status: 409 })
        if (platform === 'youtube') {
          // 英文版走已有的派生流程（复制分镜图 + 翻译大纲 + 本地化重写旁白）
          const result = await startDerive(ctx, store, story.masterId, 'en')
          await store.mutate(draft => {
            const target = findItem(draft, result.id)
            target.storyId = story.id
            target.variantPlatform = platform
            target.updatedAt = new Date().toISOString()
            return null
          })
          return json(res, 200, { id: result.id, task: publicTask(result.id), started: Boolean(result.task) })
        }
        const items = await startVerticalDerive(ctx, store, story.masterId, { maxMinutes: Number(body.maxMinutes) || 6 })
        return json(res, 200, { ids: items.map(row => row.id), started: true })
      }
      if (op === 'create') {
        const now = new Date().toISOString()
        const raw = body.story && typeof body.story === 'object' ? body.story : {}
        const title = String(raw.title ?? '').trim()
        const groupId = String(raw.groupId ?? '').trim()
        // 母版可以不给：不给就现开一个最小项目，给了才走「认领已有项目」那条路
        const masterId = String(raw.masterId ?? '').trim()
        if (!title) throw Object.assign(new Error('先写故事名'), { status: 400 })
        if (!groupId) throw Object.assign(new Error('先选一个题目（系列）'), { status: 400 })
        const story = normalizeStoryRow({
          ...raw,
          title,
          groupId,
          masterId: '',
          // approvedAt 只归 op:'approve' 管：客户端顺手传一个非空值进来，
          // 新故事就「生而过审」，四条判据和派生闸门全绕过去了
          approvedAt: '',
          id: newId('st'),
          createdAt: now,
          updatedAt: now,
        })
        if (!story) throw Object.assign(new Error('先写故事名'), { status: 400 })

        let createdMasterId = ''
        const { state, result } = await store.mutate(draft => {
          draft.groups = Array.isArray(draft.groups) ? draft.groups : []
          draft.stories = Array.isArray(draft.stories) ? draft.stories : []
          draft.series = Array.isArray(draft.series) ? draft.series : []
          draft.items = Array.isArray(draft.items) ? draft.items : []
          if (!draft.groups.some(row => row.id === groupId)) {
            throw Object.assign(new Error('找不到这个题目'), { status: 400 })
          }
          // 重名检查和写入同一把锁：锁外检查会让两个并发请求都建成功
          if (draft.stories.some(row => row.title === story.title)) {
            throw Object.assign(new Error(`已经有一个「${story.title}」故事了`), { status: 409 })
          }
          // 通道：新母版没挂通道时挂到这个题的第一条通道上，同一个题该长在同一条通道里
          const channel = draft.series.find(row => row.groupId === groupId) ?? null

          if (masterId) {
            const master = draft.items.find(row => row.id === masterId && !row.deletedAt) ?? null
            // 认领判据：要么是某条故事的母版，要么身上的 storyId 指着另一条活着的故事
            const claimed = Boolean(master) && (
              draft.stories.some(row => row.masterId === masterId)
              || draft.items.some(row => row.id === masterId && row.storyId && draft.stories
                .some(one => one.id === row.storyId && one.id !== story.id))
            )
            // 项目不存在、已删除、被别的故事占着，都回 409：别把别人的母版抢走
            if (!master || claimed) {
              throw Object.assign(new Error('这个项目已经有故事了，换一个项目当母版'), { status: 409 })
            }
            master.storyId = story.id
            delete master.variantPlatform
            master.updatedAt = now
            if (!master.seriesId && channel) master.seriesId = channel.id
            story.masterId = master.id
          } else {
            const language = channel?.language === 'en' ? 'en' : 'zh'
            const provider = draft.settings?.ttsProvider === 'minimax' ? 'minimax' : 'mimo'
            const voice = provider === 'minimax'
              ? (language === 'en' ? 'English_expressive_narrator' : 'presenter_male')
              : DEFAULT_SETTINGS.voice
            const item = {
              id: newId('bk'),
              // 母版题名跟故事名一致（故事名上限 80 字），截到 60 会让通道分集行和故事页标题对不上
              title: title.slice(0, 80),
              topic: title,
              language,
              ...(channel ? { seriesId: channel.id } : {}),
              // 母版按设计是中文 16:9 的原片：画幅和体裁固定，结构与画风沿用通道，
              // 这样同一题的母版和它的通道口径才对得上
              settings: {
                segmentSeconds: 90,
                format: 'long',
                voice,
                structure: structureOf(channel?.structure).id,
                shotMode: 'sentence',
                shotMaxSeconds: 4.5,
                width: 1920,
                height: 1080,
                visualStyle: VISUAL_STYLES[channel?.visualStyle]
                  ? channel.visualStyle
                  : DEFAULT_SETTINGS.visualStyle,
                character: '',
                appearance: '',
                intro: 'none',
                imageWidth: 2048,
                imageHeight: 1152,
              },
              rawText: '',
              angle: '',
              format: 'long',
              targetMinutes: Math.max(1, Math.min(30, Number(channel?.targetMinutes) || 12)),
              storyId: story.id,
              createdAt: now,
              updatedAt: now,
              segments: [],
              render: null,
              log: [{ at: now, text: `立项：${title}` }],
            }
            draft.items.unshift(item)
            story.masterId = item.id
            createdMasterId = item.id
          }
          draft.stories.unshift(story)
          return story
        })
        if (createdMasterId) {
          // 目录建失败不回滚故事：写稿、出图每一步都会自己 ensureItemDirs
          await store.ensureItemDirs(createdMasterId).catch(() => {})
        }
        return json(res, 200, { story: result, stories: state.stories })
      }
      if (op === 'update') {
        const id = String(body.id ?? '')
        const patch = body.story && typeof body.story === 'object' ? body.story : {}
        const { state, result } = await store.mutate(draft => {
          const hit = (draft.stories ?? []).find(row => row.id === id)
          if (!hit) throw Object.assign(new Error('找不到这个故事'), { status: 404 })
          const next = normalizeStoryRow({
            ...hit, ...patch, id: hit.id, masterId: hit.masterId, approvedAt: hit.approvedAt,
            createdAt: hit.createdAt, updatedAt: new Date().toISOString(),
          })
          if (!next) throw Object.assign(new Error('故事名不能为空'), { status: 400 })
          Object.assign(hit, next)
          return hit
        })
        return json(res, 200, { story: result, stories: state.stories })
      }
      throw Object.assign(new Error(`不认识的 story 操作：${op}`), { status: 400 })
    }
    case 'series': {
      const op = String(body.op ?? 'list')
      if (op === 'list') {
        const state = await store.read()
        return json(res, 200, { series: state.series ?? [], groups: state.groups ?? [] })
      }
      if (op === 'group-create') {
        const now = new Date().toISOString()
        const raw = body.group && typeof body.group === 'object' ? body.group : {}
        const topic = normalizeGroupRow({ ...raw, id: newId('gr'), createdAt: now, updatedAt: now })
        if (!topic) return json(res, 400, { error: '先写题目名' })
        const { state } = await store.mutate(draft => {
          draft.groups = Array.isArray(draft.groups) ? draft.groups : []
          if (draft.groups.some(row => row.name === topic.name)) {
            throw Object.assign(new Error(`已经有一个「${topic.name}」题目了`), { status: 409 })
          }
          draft.groups.unshift(topic)
          return null
        })
        return json(res, 200, { group: topic, groups: state.groups })
      }
      if (op === 'group-update') {
        const id = String(body.id ?? '').trim()
        if (!id) return json(res, 400, { error: '缺少题目 id' })
        const patch = body.group && typeof body.group === 'object' ? body.group : {}
        const { result, state } = await store.mutate(draft => {
          const hit = (draft.groups ?? []).find(row => row.id === id)
          if (!hit) throw Object.assign(new Error('找不到这个题目'), { status: 404 })
          const next = normalizeGroupRow({
            ...hit, ...patch, id: hit.id, createdAt: hit.createdAt, updatedAt: new Date().toISOString(),
          })
          if (!next) throw Object.assign(new Error('题目名不能为空'), { status: 400 })
          if (draft.groups.some(row => row.id !== id && row.name === next.name)) {
            throw Object.assign(new Error(`已经有一个「${next.name}」题目了`), { status: 409 })
          }
          Object.assign(hit, next)
          return hit
        })
        return json(res, 200, { group: result, groups: state.groups })
      }
      if (op === 'create') {
        const now = new Date().toISOString()
        const raw = body.series && typeof body.series === 'object' ? body.series : {}
        const requestedTopic = String(body.groupId ?? '').trim()
        const series = normalizeSeriesRow({
          ...raw,
          id: newId('sr'),
          platform: raw.platform || platformOfName(raw.name),
          createdAt: now,
          updatedAt: now,
        })
        if (!series) return json(res, 400, { error: '先写系列名' })
        // 题目：指定了就挂上去；没指定就按系列名开一个新题目（「案发之后｜B站」→「案发之后」）
        const topicName = String(body.groupName ?? groupNameFromSeries(series.name)).trim().slice(0, 80)
        const { state, result } = await store.mutate(draft => {
          draft.series = Array.isArray(draft.series) ? draft.series : []
          draft.groups = Array.isArray(draft.groups) ? draft.groups : []
          if (draft.series.some(row => row.name === series.name)) {
            throw Object.assign(new Error(`已经有一个「${series.name}」系列了`), { status: 409 })
          }
          let topic = null
          if (requestedTopic) {
            topic = draft.groups.find(row => row.id === requestedTopic)
            if (!topic) throw Object.assign(new Error('找不到这个题目'), { status: 404 })
          } else {
            topic = normalizeGroupRow({
              id: newId('gr'),
              name: topicName || series.name,
              brief: String(raw.brief ?? '').trim(),
              motif: String(raw.motif ?? '').trim(),
              createdAt: now,
              updatedAt: now,
            })
            if (!topic) throw Object.assign(new Error('题目名不能为空'), { status: 400 })
            draft.groups.unshift(topic)
          }
          series.groupId = topic.id
          draft.series.unshift(series)
          topic.updatedAt = now
          return { series, topic }
        })
        return json(res, 200, { series: result.series, group: result.topic, all: state.series, groups: state.groups })
      }
      if (op === 'update') {
        const id = String(body.id ?? '').trim()
        if (!id) return json(res, 400, { error: '缺少系列 id' })
        const patch = body.series && typeof body.series === 'object' ? body.series : {}
        const { result, state } = await store.mutate(draft => {
          const hit = (draft.series ?? []).find(row => row.id === id)
          if (!hit) throw Object.assign(new Error('找不到这个系列'), { status: 404 })
          const next = normalizeSeriesRow({
            ...hit,
            ...patch,
            id: hit.id,
            createdAt: hit.createdAt,
            updatedAt: new Date().toISOString(),
          })
          if (!next) throw Object.assign(new Error('系列名不能为空'), { status: 400 })
          if (next.groupId && !(draft.groups ?? []).some(row => row.id === next.groupId)) {
            throw Object.assign(new Error('找不到这个题目'), { status: 404 })
          }
          if (draft.series.some(row => row.id !== id && row.name === next.name)) {
            throw Object.assign(new Error(`已经有一个「${next.name}」系列了`), { status: 409 })
          }
          Object.assign(hit, next)
          return hit
        })
        return json(res, 200, { series: result, all: state.series, groups: state.groups })
      }
      if (op === 'attach') {
        const id = String(body.id ?? '').trim()
        const itemId = String(body.itemId ?? '').trim()
        if (!id || !itemId) return json(res, 400, { error: '缺少系列或项目 id' })
        const { result, state } = await store.mutate(draft => {
          const series = (draft.series ?? []).find(row => row.id === id)
          if (!series) throw Object.assign(new Error('找不到这个系列'), { status: 404 })
          const item = draft.items.find(row => row.id === itemId && !row.deletedAt)
          if (!item) throw Object.assign(new Error('找不到这个项目'), { status: 404 })
          if (item.seriesId === id && item.episodeNo) return item
          const maxEpisode = draft.items
            .filter(row => !row.deletedAt && row.seriesId === id)
            .reduce((max, row) => Math.max(max, Number(row.episodeNo) || 0), 0)
          item.seriesId = id
          item.episodeNo = maxEpisode + 1
          item.updatedAt = new Date().toISOString()
          series.updatedAt = item.updatedAt
          return item
        })
        return json(res, 200, { item: itemView(result), series: state.series })
      }
      return json(res, 400, { error: `不认识的系列操作：${op}` })
    }
    case 'create': {
      const { id, state } = await createItem(store, body)
      return json(res, 200, { id, items: state.items.map(itemView) })
    }
    case 'remove': {
      // 软删除：只打时间戳，文件和记录都留着，方便回收站恢复
      const id = String(body.id ?? '')
      const conflict = busyConflictError(id, '这个项目正在跑任务，等它结束或先点「停止」再删')
      if (conflict) throw conflict
      const state = await store.read()
      findItem(state, id)
      await store.mutate(draft => {
        const target = findItem(draft, id)
        target.deletedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { trashed: id })
    }
    case 'cover': {
      const id = String(body.id ?? '')
      // 出封面会读写项目文件，和后台任务并发会互相覆盖
      assertNotBusy(id)
      // 宽高来自请求体，夹到和设置页一致的区间，非法值直接 400，不让 ffmpeg 收到 NaN/天量尺寸
      const coverSize = (value, label) => {
        if (value === undefined || value === null || value === '') return undefined
        const n = Number(value)
        if (!Number.isFinite(n)) throw Object.assign(new Error(`${label}不合法`), { status: 400 })
        return Math.min(4320, Math.max(240, Math.round(n)))
      }
      const result = await makeCover(store, id, {
        ref: body.ref,
        title: body.title,
        width: coverSize(body.width, '封面宽度'),
        height: coverSize(body.height, '封面高度'),
      })
      return json(res, 200, result)
    }
    case 'publish/read': {
      const id = String(body.id ?? '')
      const state = await store.read()
      findItem(state, id)
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/topic': {
      const id = String(body.id ?? '')
      const state = await store.read()
      findItem(state, id)
      return json(res, 200, { group: await publishTopicView(store, state, id) })
    }
    case 'publish/generate': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      if (!item.render?.path) throw Object.assign(new Error('还没有成片，先合成'), { status: 400 })
      const existing = await store.readPublish(id)
      const allowed = platformsFor(item)
      // 不传平台就按项目范围生成全部；传单个平台时保留“只重写这一页”。
      const targets = Array.isArray(body.targets) && body.targets.length
        ? normalizeTargets(body.targets, allowed)
        : allowed
      const existingCoverFile = existing.cover?.path
        ? await stat(join(store.itemDir(id), existing.cover.path)).catch(() => null)
        : null
      const existingYoutubeFile = existing.coverYoutube?.path
        ? await stat(join(store.itemDir(id), existing.coverYoutube.path)).catch(() => null)
        : null
      const existingBilibiliFile = existing.coverBilibili?.path
        ? await stat(join(store.itemDir(id), existing.coverBilibili.path)).catch(() => null)
        : null
      const needCover = targets.includes('xiaohongshu') && !existingCoverFile?.isFile()
      const needYoutubeCover = targets.includes('youtube') && !existingYoutubeFile?.isFile()
      const needBilibiliCover = targets.includes('bilibili') && !existingBilibiliFile?.isFile()
      const coverSteps = Number(needCover) + Number(needYoutubeCover) + Number(needBilibiliCover)
      const total = 1 + coverSteps
      const task = startTask(id, 'publish-copy', total, async ({ report, signal }) => {
        report(0, '正在写' + targets.map(platformId => PLATFORMS[platformId].label).join(' / ') + '文案…')
        const result = await generateCopyVariants(ctx, {
          item,
          targets,
          route: item.model ?? null,
          signal,
          onProgress: progress => {
            const written = Number(progress?.text) || 0
            const thought = Number(progress?.reasoning) || 0
            report(0, '正在写文案（已写 ' + written + ' 字' + (thought ? '，思考 ' + thought + ' 字' : '') + '）')
          },
        })
        const generated = result.variants ?? {}
        const generatedEmpty = targets.filter(platformId => variantIsEmpty(platformId, generated[platformId] ?? {}))
        if (generatedEmpty.length === targets.length) {
          throw new Error('模型没有返回可用的文案，点「一键生成」再试一次')
        }
        await store.mutatePublish(id, draft => {
          // 单平台重新生成只覆盖这个平台，不改发布范围；模型漏掉的平台保留旧文案
          draft.targets = allowed
          for (const platformId of targets) {
            const next = generated[platformId] ?? {}
            if (!variantIsEmpty(platformId, next)) {
              draft.variants[platformId] = sanitizeVariant(platformId, next)
            }
          }
          return null
        })
        let step = 1
        if (needCover) {
          report(step, '正在生成小红书封面…')
          await makePublishCover(store, id, {}).catch(() => null)
          step += 1
        }
        if (needYoutubeCover) {
          report(step, '正在生成 YouTube 缩略图…')
          await makeYouTubeCover(store, id, {}).catch(() => null)
          step += 1
        }
        if (needBilibiliCover) {
          report(step, '正在生成 B站封面…')
          await makeBilibiliCover(store, id, {}).catch(() => null)
          step += 1
        }
        const keptLabel = generatedEmpty.map(platformId => PLATFORMS[platformId].label).join(' / ')
        const baseText = result.issues?.length
          ? '文案有 ' + result.issues.length + ' 处超限，请在页面上改'
          : '完成'
        report(total, baseText + (keptLabel ? '；' + keptLabel + ' 没生成，保留原文案' : ''))
        return { model: result.model, issues: result.issues ?? [], keptPlatforms: generatedEmpty }
      })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'publish/save': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      // 发布范围按项目体裁固定；忽略客户端传 targets，避免旧 bundle 把范围改窄
      const allowed = platformsFor(item)
      const variants = body.variants && typeof body.variants === 'object' ? body.variants : null
      await store.mutatePublish(id, draft => {
        draft.targets = allowed
        if (variants) {
          for (const platformId of allowed) {
            if (!(platformId in variants)) continue
            draft.variants[platformId] = sanitizeVariant(platformId, { ...draft.variants[platformId], ...variants[platformId] })
          }
        }
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/revise': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      const publish = await store.readPublish(id)
      const allowed = ['title', 'body', 'coverText']
      const scope = [...new Set((Array.isArray(body.scope) ? body.scope : []).map(String).filter(id => allowed.includes(id)))]
      if (!scope.length) throw Object.assign(new Error('至少选择一个要修改的字段'), { status: 400 })
      const feedback = String(body.feedback ?? '').trim().slice(0, 500)
      if (feedback.length < 2) throw Object.assign(new Error('修改意见太短，至少写两个字'), { status: 400 })
      const conflict = busyConflictError(id, '正在跑任务，等结束再改')
      if (conflict) throw conflict
      // 新意见一提交就作废旧提案，避免旧提案弹窗和新任务同时存在
      await store.mutatePublish(id, draft => {
        draft.revisions = (draft.revisions ?? []).map(row => (row.status === 'proposed' ? { ...row, status: 'rejected' } : row))
        return null
      })
      const task = startTask(id, 'publish-revise', 1, async ({ report, signal }) => {
        report(0, '正在按意见修改' + scope.map(id => ({ title: '标题', body: '正文', coverText: '封面大字' }[id])).join(' / ') + '…')
        const result = await reviseCopy(ctx, {
          item,
          publish,
          scope,
          feedback,
          route: item.model ?? null,
          signal,
        }).catch(err => {
          const raw = String(err?.message ?? '') + ' ' + String(err?.cause?.code ?? '')
          if (/ETIMEDOUT|ECONNRESET|ECONNREFUSED|fetch failed|Request timed out|network/i.test(raw)) {
            throw new Error('模型请求超时（网络或模型通道不稳），已自动重试仍失败。稍后再点一次「提意见」；如果一直超时，去设置里换一个模型。')
          }
          throw err
        })
        const revision = {
          id: newId('rev'),
          at: new Date().toISOString(),
          scope,
          feedback,
          status: 'proposed',
          before: revisionBefore(publish, scope),
          after: result.after,
          model: result.model,
          note: result.note,
          appliedAt: null,
        }
        await store.mutatePublish(id, draft => {
          draft.revisions.push(revision)
          draft.revisions = draft.revisions.slice(-30)
          return null
        })
        report(1, '改好了，等你采用')
        return { revisionId: revision.id }
      })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'publish/revise/apply': {
      const id = String(body.id ?? '')
      const revisionId = String(body.revisionId ?? '')
      const state = await store.read()
      findItem(state, id)
      const conflict = busyConflictError(id, '正在跑任务，等结束再采用')
      if (conflict) throw conflict
      const publish = await store.readPublish(id)
      const revision = (publish.revisions ?? []).find(row => row.id === revisionId)
      if (!revision) throw Object.assign(new Error('找不到这份修改提案'), { status: 404 })
      if (revision.status !== 'proposed') throw Object.assign(new Error('这份提案已经处理过了'), { status: 409 })
      const changed = revisionMismatch(publish, revision)
      if (changed.length && !body.force) {
        throw Object.assign(new Error('当前' + changed.join('、') + '已经改过，先确认是否仍采用这份提案'), { status: 409, code: 'changed' })
      }
      let renderedCover = null
      if (revision.scope.includes('coverText')) {
        const candidates = revision.after.coverTexts ?? []
        const index = Math.max(0, Math.min(candidates.length - 1, Number(body.coverTextIndex) || 0))
        const text = String(candidates[index] ?? '').trim()
        if (!text) throw Object.assign(new Error('没有可用的封面大字候选'), { status: 400 })
        renderedCover = await makePublishCover(store, id, { title: text, textSource: 'manual' })
      }
      await store.mutatePublish(id, draft => {
        if (revision.scope.includes('title') || revision.scope.includes('body')) {
          const next = { ...draft.variants.xiaohongshu }
          if (revision.scope.includes('title')) next.title = revision.after.title ?? ''
          if (revision.scope.includes('body')) next.body = revision.after.body ?? ''
          draft.variants.xiaohongshu = sanitizeVariant('xiaohongshu', next)
        }
        const target = (draft.revisions ?? []).find(row => row.id === revisionId)
        if (target) {
          target.status = 'accepted'
          target.appliedAt = new Date().toISOString()
          if (renderedCover) target.appliedCoverText = renderedCover.title
        }
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/revise/discard': {
      const id = String(body.id ?? '')
      const revisionId = String(body.revisionId ?? '')
      const state = await store.read()
      findItem(state, id)
      await store.mutatePublish(id, draft => {
        const target = (draft.revisions ?? []).find(row => row.id === revisionId)
        if (target && target.status === 'proposed') target.status = 'rejected'
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/revise/revert': {
      const id = String(body.id ?? '')
      const revisionId = String(body.revisionId ?? '')
      const state = await store.read()
      findItem(state, id)
      const conflict = busyConflictError(id, '正在跑任务，等结束再回滚')
      if (conflict) throw conflict
      const publish = await store.readPublish(id)
      const revision = (publish.revisions ?? []).find(row => row.id === revisionId)
      if (!revision) throw Object.assign(new Error('找不到这份历史提案'), { status: 404 })
      if (revision.status !== 'accepted') throw Object.assign(new Error('只有已采用的提案可以回滚'), { status: 409 })
      const coverRollback = revisionCoverRollback(publish, revision)
      if (coverRollback) await makePublishCover(store, id, coverRollback)
      await store.mutatePublish(id, draft => {
        const next = { ...draft.variants.xiaohongshu }
        if (revision.scope.includes('title')) next.title = revision.before.title ?? ''
        if (revision.scope.includes('body')) next.body = revision.before.body ?? ''
        draft.variants.xiaohongshu = sanitizeVariant('xiaohongshu', next)
        const target = (draft.revisions ?? []).find(row => row.id === revisionId)
        if (target) target.status = 'reverted'
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/cover': {
      const id = String(body.id ?? '')
      const state = await store.read()
      findItem(state, id)
      const conflict = busyConflictError(id, '正在跑任务，等结束再生成封面')
      if (conflict) throw conflict
      const platform = body.platform === 'youtube' || body.platform === 'bilibili' ? body.platform : 'xiaohongshu'
      const options = {
        title: body.title,
        headline: body.headline,
        subline: body.subline,
        badge: body.badge,
        style: body.style,
        ref: body.ref,
        layout: body.layout,
        fontScale: body.fontScale,
        textSource: body.textSource,
      }
      if (platform === 'youtube') await makeYouTubeCover(store, id, options)
      else if (platform === 'bilibili') await makeBilibiliCover(store, id, options)
      else await makePublishCover(store, id, options)
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/vertical': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      if (!item.render?.path) throw Object.assign(new Error('还没有成片，先合成'), { status: 400 })
      // 走后台任务而不是同步路由：几分钟的编码要和「合成」共用同一把任务锁，
      // 否则竖版读到一半，成片页的合成会把 renders/video.mp4 覆盖掉。
      const task = startTask(id, 'publish-vertical', 1, async ({ report, signal }) => {
        report(0, '正在生成小红书竖版…')
        const result = await ensureVerticalRendition(store, state, item, {
          force: body.force !== false,
          signal,
        })
        report(1, result?.skipped ? '母版已是竖屏，无需派生' : '小红书竖版已完成')
        return result
      }, { timeoutMs: 30 * 60 * 1000 })
      return json(res, 200, { task: publicTask(id) })
    }
    case 'publish/cover-ai': {
      const id = String(body.id ?? '')
      const conflict = busyConflictError(id, '正在跑任务，等结束再生成封面')
      if (conflict) throw conflict
      await store.read()
      const task = await startCoverBackground(store, id, body)
      return json(res, 200, {
        task: publicTask(id) ?? { kind: 'publish-cover-ai', running: true },
        started: Boolean(task),
      })
    }
    case 'publish/cover-as-video': {
      const id = String(body.id ?? '')
      const state = await store.read()
      findItem(state, id)
      const conflict = busyConflictError(id, '正在跑任务，等结束再把封面设为视频首帧')
      if (conflict) throw conflict
      await applyYouTubeCoverAsVideoCover(store, id)
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/cards': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      const conflict = busyConflictError(id, '正在跑任务，等结束再做图文卡片')
      if (conflict) throw conflict
      const count = Math.min(10, Math.max(2, Number(body.count) || 10))
      let fresh = await store.readPublish(id)
      let coverAbs = fresh.cover?.path ? join(store.itemDir(id), fresh.cover.path) : ''
      if (!coverAbs || !(await stat(coverAbs).catch(() => null))) {
        await makePublishCover(store, id, {})
        fresh = await store.readPublish(id)
        coverAbs = fresh.cover?.path ? join(store.itemDir(id), fresh.cover.path) : ''
      }
      if (!coverAbs || !(await stat(coverAbs).catch(() => null))) {
        throw Object.assign(new Error('小红书封面还没生成，先补一张 3:4 封面'), { status: 400 })
      }
      const cards = [{
        path: fresh.cover.path,
        title: String(fresh.cover.title ?? '').slice(0, 100),
        kind: 'cover',
        at: new Date().toISOString(),
      }]
      const segments = (item.segments ?? []).filter(seg => seg.imagePath).slice(0, count - 1)
      for (let index = 0; index < segments.length; index += 1) {
        const seg = segments[index]
        const title = String(seg.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 26) || ('第 ' + (index + 1) + ' 幕')
        const card = await renderCoverImage(store, id, {
          ref: 'segment:' + seg.id,
          title,
          width: 1080,
          height: 1440,
          maxText: 26,
          layout: 'bottom',
          fontScale: 0.9,
        })
        cards.push({ path: card.path, title: card.title, kind: 'segment', at: new Date().toISOString() })
      }
      if (cards.length < 2) throw Object.assign(new Error('至少需要一张分镜图才能做图文卡片'), { status: 400 })
      await store.mutatePublish(id, draft => {
        draft.cards = cards
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/clip': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      if (!item.render?.path) throw Object.assign(new Error('还没有成片，先合成'), { status: 400 })
      const conflict = busyConflictError(id, '正在跑任务，等结束再切主帖')
      if (conflict) throw conflict
      const source = join(store.itemDir(id), item.render.path)
      const sourceInfo = await stat(source).catch(() => null)
      if (!sourceInfo?.isFile()) throw Object.assign(new Error('成片文件不见了，重新合成一次'), { status: 400 })
      const video = await videoInfo(store, state, item)
      const total = Number(video?.secs) || Number(item.render.secs) || 0
      if (!total) throw Object.assign(new Error('读不出成片时长，重新合成一次再切'), { status: 400 })
      const win = clipWindow(total, body.start, 60)
      if (win.secs < 1) throw Object.assign(new Error('切片窗口为空'), { status: 400 })
      const dirs = await store.ensureItemDirs(id)
      const clipDir = join(dirs.base, 'clips')
      await mkdir(clipDir, { recursive: true })
      const out = join(clipDir, 'x-main-60s.mp4')
      await new Promise((resolve, reject) => {
        execFile(FFMPEG, [
          '-y', '-v', 'error',
          '-ss', String(win.start), '-i', source, '-t', String(win.secs),
          '-map', '0:v:0', '-map', '0:a?',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
          '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
          out,
        ], { timeout: 10 * 60_000 }, err => {
          if (err) reject(new Error('切主帖失败：' + String(err.message).slice(0, 160)))
          else resolve()
        })
      })
      await store.mutatePublish(id, draft => {
        draft.clip = {
          path: 'clips/x-main-60s.mp4',
          start: win.start,
          secs: win.secs,
          at: new Date().toISOString(),
        }
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'publish/export': {
      const id = String(body.id ?? '')
      const state = await store.read()
      const item = findItem(state, id)
      if (!item.render?.path) throw Object.assign(new Error('还没有成片，先合成'), { status: 400 })
      const conflict = busyConflictError(id, '正在跑任务，等结束再导出')
      if (conflict) throw conflict
      const targets = platformsFor(item)
      const settings = effectiveSettings(state, item)
      await store.mutatePublish(id, draft => { draft.targets = targets; return null })
      let fresh = await store.readPublish(id)
      // 横屏长片发小红书需要竖版成片；缺失或母版重渲过就派生一份，失败不阻断（退回横屏母版）。
      if (targets.includes('xiaohongshu') && Number(settings.width) > Number(settings.height)) {
        try {
          await ensureVerticalRendition(store, state, item, { force: false })
          fresh = await store.readPublish(id)
        } catch (err) {
          await store.mutate(draft => {
            const target = findItem(draft, id)
            target.log.push({ at: new Date().toISOString(), text: `小红书竖版跳过：${String(err.message ?? err).slice(0, 80)}` })
            return null
          }).catch(() => {})
        }
      }
      const verticalAbs = fresh.vertical?.path ? join(store.itemDir(id), fresh.vertical.path) : ''
      const verticalExists = Boolean(
        verticalAbs
        && await stat(verticalAbs).catch(() => null)
        && (!fresh.vertical.sourceRenderAt || fresh.vertical.sourceRenderAt === item.render?.at),
      )
      // 小红书封面在发布包里是独立文件；没有就顺手补一张，补不出来再交给检查项提示
      let coverAbs = fresh.cover?.path ? join(store.itemDir(id), fresh.cover.path) : ''
      if (targets.includes('xiaohongshu') && !(coverAbs && await stat(coverAbs).catch(() => null))) {
        await makePublishCover(store, id, {}).catch(() => null)
        fresh = await store.readPublish(id)
        coverAbs = fresh.cover?.path ? join(store.itemDir(id), fresh.cover.path) : ''
      }
      let youtubeCoverAbs = fresh.coverYoutube?.path ? join(store.itemDir(id), fresh.coverYoutube.path) : ''
      if (targets.includes('youtube') && !(youtubeCoverAbs && await stat(youtubeCoverAbs).catch(() => null))) {
        await makeYouTubeCover(store, id, {}).catch(() => null)
        fresh = await store.readPublish(id)
        youtubeCoverAbs = fresh.coverYoutube?.path ? join(store.itemDir(id), fresh.coverYoutube.path) : ''
      }
      let bilibiliCoverAbs = fresh.coverBilibili?.path ? join(store.itemDir(id), fresh.coverBilibili.path) : ''
      if (targets.includes('bilibili') && !(bilibiliCoverAbs && await stat(bilibiliCoverAbs).catch(() => null))) {
        await makeBilibiliCover(store, id, {}).catch(() => null)
        fresh = await store.readPublish(id)
        bilibiliCoverAbs = fresh.coverBilibili?.path ? join(store.itemDir(id), fresh.coverBilibili.path) : ''
      }
      const video = await videoInfo(store, state, item)
      const overlap = settings.transition && settings.transition !== 'none' ? 0.4 : 0
      const offset = (settings.intro === 'title' ? INTRO_SECONDS : 0)
        + (item.cover?.path && settings.coverInVideo !== false ? COVER_SECONDS : 0)
      const chapters = targets.includes('youtube')
        ? chapterTimeline(item.segments, item.outline, { overlap, offset })
        : []
      const language = item.language === 'en' ? 'en' : 'zh'
      const checks = publishChecks(fresh, targets, video, Boolean(coverAbs && await stat(coverAbs).catch(() => null)), {
        youtubeCoverExists: Boolean(youtubeCoverAbs && await stat(youtubeCoverAbs).catch(() => null)),
        bilibiliCoverExists: Boolean(bilibiliCoverAbs && await stat(bilibiliCoverAbs).catch(() => null)),
        vertical: verticalExists ? fresh.vertical : null,
        verticalExists,
        chapters,
        language,
      })
      const blocking = checks.filter(check => check.state === 'error')
      if (!video) throw Object.assign(new Error('成片文件不见了，重新合成一次'), { status: 400 })
      if (blocking.length) {
        const first = blocking[0]
        throw Object.assign(new Error('还有 ' + blocking.length + ' 项超过平台限制，先改文案：' + first.label + ' ' + first.detail), { status: 400 })
      }
      const exportItem = video.secs && video.secs !== item.render?.secs
        ? { ...item, render: { ...item.render, secs: video.secs } }
        : item
      // 旧竖版对不上当前母版时，发布包里退回横屏母版，别把过期文件发给小红书。
      // 必须放在封面补齐之后：否则刚补出来的封面不会进包。
      const exportPublish = verticalExists ? fresh : { ...fresh, vertical: null }
      const result = await buildExport({
        baseDir: store.itemDir(id),
        item: exportItem,
        publish: exportPublish,
        targets,
        ruleVersion: RULE_VERSION,
        chapters,
        language,
      })
      await store.mutatePublish(id, draft => {
        draft.exports = [...(draft.exports ?? []), {
          at: new Date().toISOString(),
          stamp: result.stamp,
          dir: result.relDir,
          targets,
        }].slice(-20)
        return null
      })
      let copied = null
      const dir = String(body.dir ?? '').trim()
      if (dir) {
        try {
          await mkdir(dir, { recursive: true })
          const dest = join(dir, result.folderName)
          const relToSource = relative(resolve(result.absDir), resolve(dest))
          // Windows 跨盘时 relative() 返回带盘符的绝对路径，不能当成「在包里」
          const insideSource = !relToSource
            || (!isAbsolute(relToSource) && relToSource !== '..' && !relToSource.startsWith('..' + sep))
          if (insideSource) {
            throw Object.assign(new Error('导出目录不能放在发布包自己里面'), { status: 400 })
          }
          await cp(result.absDir, dest, { recursive: true })
          copied = dest
        } catch (err) {
          // 只有附带复制失败才降级成 copied.error；校验错误仍按 400 返回
          if (err.status) throw err
          copied = { error: String(err.message || err).slice(0, 200) }
        }
      }
      return json(res, 200, {
        export: {
          stamp: result.stamp,
          relDir: result.relDir,
          folderName: result.folderName,
          files: result.files.map(file => ({ path: file.path, name: file.name, bytes: file.bytes })),
          copied,
        },
        publish: await publishView(store, state, id),
      })
    }
    case 'publish/record': {
      const id = String(body.id ?? '')
      const platformId = String(body.platform ?? '')
      if (!PLATFORMS[platformId]) throw Object.assign(new Error('不支持的平台'), { status: 400 })
      const state = await store.read()
      findItem(state, id)
      // 合并而不是重建：取消标记只改 status，不能把已保存的链接/备注/数据一起删掉。
      // 字段用 hasOwnProperty 区分「没传」和「显式清空」（saveLink 传 url:'' 仍能清空）。
      const hasUrl = Object.prototype.hasOwnProperty.call(body, 'url')
      const hasNote = Object.prototype.hasOwnProperty.call(body, 'note')
      const wantStatus = body.status === 'published' || body.status === 'pending' ? body.status : null
      await store.mutatePublish(id, draft => {
        const records = draft.records ?? []
        const prev = records.find(row => row.platform === platformId)
        const rest = records.filter(row => row.platform !== platformId)
        const status = wantStatus ?? prev?.status ?? 'pending'
        if (prev || status === 'published' || hasUrl || hasNote) {
          rest.push({
            platform: platformId,
            status,
            url: hasUrl ? String(body.url ?? '') : (prev?.url ?? ''),
            note: hasNote ? String(body.note ?? '') : (prev?.note ?? ''),
            at: prev && prev.status === status ? (prev.at ?? new Date().toISOString()) : new Date().toISOString(),
            metrics: body.metrics && typeof body.metrics === 'object' ? body.metrics : (prev?.metrics ?? {}),
          })
        }
        draft.records = rest
        return null
      })
      return json(res, 200, { publish: await publishView(store, state, id) })
    }
    case 'trash-list': {
      const state = await store.read()
      const days = trashDays(state)
      const rows = await Promise.all((state.items ?? [])
        .filter(item => item.deletedAt)
        .sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt)))
        .map(async item => ({
          id: item.id,
          title: item.title,
          deletedAt: item.deletedAt,
          expiresAt: new Date(Date.parse(item.deletedAt) + days * 86400_000).toISOString(),
          segments: (item.segments ?? []).length,
          hasRender: Boolean(item.render?.path),
        })))
      return json(res, 200, { items: rows, days })
    }
    case 'trash-restore': {
      const id = String(body.id ?? '')
      await store.mutate(draft => {
        const target = draft.items.find(row => row.id === id)
        if (!target) throw Object.assign(new Error('回收站里没有这一项'), { status: 404 })
        delete target.deletedAt
        return null
      })
      return json(res, 200, { restored: id })
    }
    case 'trash-purge': {
      // 单个彻底删除，或传 all 清空
      const id = String(body.id ?? '')
      const state = await store.read()
      const victims = body.all
        ? (state.items ?? []).filter(item => item.deletedAt)
        : (state.items ?? []).filter(item => item.id === id && item.deletedAt)
      if (!victims.length) throw Object.assign(new Error('没有可删除的项'), { status: 404 })
      const victimIds = new Set(victims.map(item => item.id))
      // 快照只用来缩小范围；锁内复核 deletedAt 与任务占用，避免和“还原 / 出图”并发时误删
      const { result: removed } = await store.mutate(draft => {
        const hit = draft.items.filter(row => victimIds.has(row.id) && row.deletedAt && !taskBusy(row.id))
        const gone = new Set(hit.map(row => row.id))
        draft.items = draft.items.filter(row => !gone.has(row.id))
        return hit.map(row => row.id)
      })
      for (const id of removed) {
        await rm(store.itemDir(id), { recursive: true, force: true }).catch(() => {})
      }
      const skipped = [...victimIds].filter(id => !removed.includes(id))
      return json(res, 200, { purged: removed, skipped })
    }
    case 'outline': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startOutline(ctx, store, id, body.regenerate === true)
      return json(res, 200, {
        task: publicTask(id) ?? { kind: 'outline', running: true },
        started: Boolean(task),
      })
    }
    case 'outline/save': {
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const state = await store.read()
      const item = findItem(state, id)
      const structure = structureOf(item.settings?.structure ?? 'entireHistory')
      let outline
      try {
        outline = normalizeStructuredOutline(body.outline, {
          structure: structure.id,
          minutes: item.targetMinutes,
          language: item.language === 'en' ? 'en' : 'zh',
        })
      } catch (err) {
        throw Object.assign(new Error(err?.message ?? '大纲不完整'), { status: 400 })
      }
      const { state: next } = await store.mutate(draft => {
        const target = findItem(draft, id)
        // 已有稿件时，章节只能按位改名：增删章节或重名会让 segments[].chapter 无法可靠映射，
        // 派生时整章镜头会被静默并到第 1 章。重名/增删直接拒绝，改名则同步到每一段。
        const old = target.outline
        if (target.segments?.length && old?.chapters?.length) {
          const oldTitles = [...(old.coldOpen ? [String(old.coldOpen.title ?? '')] : []), ...old.chapters.map(row => String(row.title ?? ''))]
          const newTitles = [...(outline.coldOpen ? [String(outline.coldOpen.title ?? '')] : []), ...outline.chapters.map(row => String(row.title ?? ''))]
          if (oldTitles.length !== newTitles.length || new Set(newTitles).size !== newTitles.length) {
            throw Object.assign(new Error('已有稿件时不能增删章节或使用重复章节名；请先按大纲重新扩写'), { status: 409 })
          }
          const rename = new Map(oldTitles.map((title, index) => [title, newTitles[index]]))
          for (const seg of target.segments) {
            const nextTitle = rename.get(String(seg.chapter ?? ''))
            if (nextTitle) seg.chapter = nextTitle
          }
        }
        target.outline = outline
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(next, id)) })
    }
    case 'expand': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startExpand(ctx, store, id, body.replace === true)
      return json(res, 200, {
        task: publicTask(id) ?? { kind: 'script', running: true },
        started: Boolean(task),
      })
    }
    case 'cold-open': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startColdOpen(ctx, store, id, body.coldOpen && typeof body.coldOpen === 'object' ? body.coldOpen : {})
      return json(res, 200, {
        task: publicTask(id) ?? { kind: 'cold-open', running: true },
        started: Boolean(task),
      })
    }
    case 'derive': {
      const id = String(body.id ?? '')
      await store.read()
      const result = await startDerive(ctx, store, id, body.language === 'en' ? 'en' : 'zh')
      return json(res, 200, { id: result.id, task: publicTask(result.id), started: Boolean(result.task) })
    }
    case 'derive/write': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startDeriveWrite(ctx, store, id, body.replace === true)
      return json(res, 200, { task: publicTask(id) ?? { kind: 'script', running: true }, started: Boolean(task) })
    }
    case 'shot-text': {
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const segId = String(body.segId ?? '')
      const shotId = String(body.shotId ?? '')
      const text = String(body.text ?? '').trim()
      if (!text) throw Object.assign(new Error('旁白不能为空'), { status: 400 })
      const { state } = await store.mutate(draft => {
        const target = findItem(draft, id)
        if (target.derivedMode !== 'sharedShots') throw Object.assign(new Error('这个项目不是派生项目'), { status: 400 })
        const seg = target.segments.find(row => row.id === segId)
        if (!seg) throw Object.assign(new Error('找不到这一段'), { status: 404 })
        const shot = (seg.shots ?? []).find(row => row.id === shotId)
        if (!shot) throw Object.assign(new Error('找不到这一镜'), { status: 404 })
        shot.text = text.slice(0, 240)
        const joiner = target.language === 'en' ? ' ' : ''
        seg.text = seg.shots.map(row => String(row.text ?? '').trim()).filter(Boolean).join(joiner)
        seg.audioPath = null
        seg.audioSecs = 0
        target.render = null
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(state, id)) })
    }
    case 'script': {
      const id = String(body.id ?? '')
      await store.read()
      const secrets = await store.readSecrets()
      const task = await startScript(ctx, store, secrets, id)
      return json(res, 200, { task: publicTask(id) ?? { kind: 'script', running: true }, started: Boolean(task) })
    }
    case 'segments': {
      // 手改稿：只动文字和画面提示词，已有音画保留（改了文字会提示重新配音）
      const id = String(body.id ?? '')
      assertNotBusy(id)
      // 派生项目的图与分镜来自源项目；整段改文字会把 shots/images 清掉，必须走 shot-text
      const current = findItem(await store.read(), id)
      if (current.derivedMode === 'sharedShots') {
        const writesText = (body.segment && Object.prototype.hasOwnProperty.call(body.segment, 'text')) || Array.isArray(body.segments)
        if (writesText) throw Object.assign(new Error('派生项目按镜改词，请用分镜稿编辑器'), { status: 400 })
      }

      // 单段更新：客户端只提交自己这一段。两段连着改时不会用旧快照覆盖前一段。
      if (body.segment && typeof body.segment === 'object') {
        const segId = String(body.segment.id ?? '')
        if (!segId) throw Object.assign(new Error('缺少分段 id'), { status: 400 })
        const { state } = await store.mutate(draft => {
          // 前面的 assertNotBusy 到拿锁之间可能被 startTask 插进来，锁内再复核一次
          const conflict = busyConflictError(id, '项目正在跑任务，等结束再改稿')
          if (conflict) throw conflict
          const target = findItem(draft, id)
          const seg = target.segments.find(row => row.id === segId)
          if (!seg) throw Object.assign(new Error('找不到这一段'), { status: 404 })
          let contentChanged = false
          if (typeof body.segment.text === 'string') {
            const text = body.segment.text.trim()
            if (!text) throw Object.assign(new Error('旁白不能为空'), { status: 400 })
            if (text !== seg.text) {
              seg.text = text
              seg.audioPath = null
              seg.audioSecs = 0
              // 句子变了，按句切出来的分镜和时间轴都作废
              seg.shots = []
              seg.imagePath = null
              seg.imageAt = null
              seg.imageSize = null
              // 旧图已经作废，锁必须一并解除；否则「补缺图/全部重出」会一直跳过这段，UI 也无法解锁
              seg.imageLocked = false
              contentChanged = true
            }
          }
          if (typeof body.segment.imagePrompt === 'string') {
            const imagePrompt = body.segment.imagePrompt.trim()
            if (imagePrompt !== seg.imagePrompt) contentChanged = true
            seg.imagePrompt = imagePrompt
          }
          if (typeof body.segment.imageLocked === 'boolean') {
            if (body.segment.imageLocked && !seg.imagePath) {
              throw Object.assign(new Error('先有一张画面才能锁定'), { status: 400 })
            }
            seg.imageLocked = body.segment.imageLocked
          }
          seg.error = null
          if (contentChanged) target.render = null
          target.updatedAt = new Date().toISOString()
          return null
        })
        return json(res, 200, { item: itemView(findItem(state, id)) })
      }

      // 整批替换必须显式带上数组：字段漏传/拼错时不能把整篇稿件静默清空
      if (!Array.isArray(body.segments)) {
        throw Object.assign(new Error('缺少 segments 数组；单段保存请用 segment 对象'), { status: 400 })
      }
      if (!body.segments.length && body.replaceAll !== true) {
        throw Object.assign(new Error('清空全部稿件需要显式传 replaceAll:true'), { status: 400 })
      }
      const rows = body.segments
      const { state } = await store.mutate(draft => {
        // 同单段保存：锁内复核占用，避免任务跑起来后整批覆盖稿件
        const conflict = busyConflictError(id, '项目正在跑任务，等结束再改稿')
        if (conflict) throw conflict
        const target = findItem(draft, id)
        const byId = new Map(target.segments.map(row => [row.id, row]))
        const next = []
        for (const row of rows) {
          const text = String(row?.text ?? '').trim()
          if (!text) continue
          const existing = byId.get(row.id)
          const base = existing ?? { id: newId('seg'), audioPath: null, audioSecs: 0, imagePath: null }
          const textChanged = base.text !== text
          next.push({
            ...base,
            id: base.id,
            text,
            imagePrompt: String(row.imagePrompt ?? base.imagePrompt ?? '').trim(),
            // 文字变了，旧音频就作废；画面提示词变了，旧图不一定对，但先留着等用户决定
            ...(textChanged ? { audioPath: null, audioSecs: 0, shots: [], imagePath: null, imageAt: null, imageSize: null, imageLocked: false } : {}),
            error: null,
          })
        }
        next.forEach((row, index) => { row.idx = index })
        target.segments = next
        target.render = null
        target.updatedAt = new Date().toISOString()
        return null
      })
      const id2 = String(body.id ?? '')
      return json(res, 200, { item: itemView(findItem(state, id2)) })
    }
    case 'tts': {
      const id = String(body.id ?? '')
      const secrets = await store.readSecrets()
      const only = Array.isArray(body.only) ? body.only.map(String) : null
      await startVoice(store, secrets, id, only)
      return json(res, 200, { task: publicTask(id) })
    }
    case 'style-sheet': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startStyleSheet(ctx, store, id)
      return json(res, 200, { task: publicTask(id) ?? { kind: 'style-sheet', running: true }, started: Boolean(task) })
    }
    case 'image': {
      const id = String(body.id ?? '')
      const secrets = await store.readSecrets()
      const only = Array.isArray(body.only) ? body.only.map(String) : null
      const started = await startImages(ctx, store, secrets, id, only, typeof body.note === 'string' ? body.note.slice(0, 300) : '', { force: body.force === true })
      if (started?.skipped) {
        return json(res, 200, {
          task: null,
          skipped: true,
          message: '没有要补的图：目标画面都已出过或已锁定；要覆盖重画请点「全部重出图」。',
        })
      }
      return json(res, 200, { task: publicTask(id) })
    }
    case 'image/vertical': {
      // 竖版图：母版每一句按 9:16 构图另出一张，供小红书 / X 版本复用
      const id = String(body.id ?? '')
      const secrets = await store.readSecrets()
      const only = Array.isArray(body.only) ? body.only.map(String) : null
      const started = await startVerticalImages(ctx, store, secrets, id, only, typeof body.note === 'string' ? body.note.slice(0, 300) : '', { force: body.force === true })
      if (started?.skipped) {
        return json(res, 200, {
          task: null,
          skipped: true,
          message: '竖版图都出过了；要重画请点「全部重出竖版图」。',
        })
      }
      return json(res, 200, { task: publicTask(id) })
    }
    case 'finish': {
      // 最后一步：缺的音补上、然后合成，一次点完
      const id = String(body.id ?? '')
      const conflict = busyConflictError(id, '这个项目正在跑任务，等它结束')
      if (conflict) throw conflict
      const secrets = await store.readSecrets()
      await startFinish(store, secrets, id)
      return json(res, 200, { task: publicTask(id) })
    }
    case 'render': {
      const id = String(body.id ?? '')
      await startRender(store, id)
      return json(res, 200, { task: publicTask(id) })
    }
    case 'cancel': {
      const id = String(body.id ?? '')
      const cancelled = cancelTask(id)
      if (cancelled) return json(res, 200, { cancelled })
      // 任务在另一个 Host 进程里跑：本窗口没有它的句柄，只能去那个窗口停
      if (isTaskLocked(id)) {
        return json(res, 200, { cancelled: false, lockedByOther: true, message: '任务在另一个窗口里跑，本窗口停不了；去那个窗口点停止' })
      }
      return json(res, 200, { cancelled: false })
    }
    case 'settings': {
      const patch = body.settings && typeof body.settings === 'object' ? body.settings : {}
      const allowed = Object.keys(DEFAULT_SETTINGS)
      const clean = {}
      for (const key of allowed) {
        if (!(key in patch)) continue
        const value = patch[key]
        if (typeof DEFAULT_SETTINGS[key] === 'number') {
          const n = clampNumberSetting(key, value)
          if (n !== null) clean[key] = n
        } else if (typeof DEFAULT_SETTINGS[key] === 'boolean') {
          clean[key] = Boolean(value)
        } else if (typeof value === 'string') {
          clean[key] = value.slice(0, 500)
        }
      }
      const { state } = await store.mutate(draft => {
        draft.settings = { ...draft.settings, ...clean }
        return null
      })
      return json(res, 200, { settings: publicSettings(settingsFor(state)) })
    }
    case 'secrets': {
      // 只写不读：接口永远不回显密钥本身
      const patch = {}
      if (typeof body.ttsKey === 'string') patch.ttsKey = body.ttsKey.trim()
      if (typeof body.imageKey === 'string') patch.imageKey = body.imageKey.trim()
      if (typeof body.coverImageKey === 'string') patch.coverImageKey = body.coverImageKey.trim()
      if (!Object.keys(patch).length) return json(res, 400, { error: '没有要保存的密钥' })
      const secrets = await store.writeSecrets(patch)
      return json(res, 200, {
        secrets: {
          ttsKey: Boolean(secrets.ttsKey),
          imageKey: Boolean(secrets.imageKey),
          coverImageKey: Boolean(secrets.coverImageKey),
        },
      })
    }
    default:
      return json(res, 404, { error: '接口不存在' })
  }
}

/** 把 DSH 里已接的提供方和模型列出来，写稿时可以换。 */
async function listEngines(ctx) {
  const llm = ctx.get('llm')
  if (!llm) return []
  const providers = await llm.listProviders()
  const settled = await Promise.allSettled(providers.map(async provider => ({
    provider: provider.id,
    name: provider.name || provider.id,
    models: (await llm.listModels(provider.id)).map(row => ({ id: row.id, name: row.name || row.id })),
  })))
  return settled.filter(row => row.status === 'fulfilled').map(row => row.value).filter(row => row.models.length)
}

async function probeFfmpeg() {
  return new Promise(resolve => {
    execFile(FFMPEG, ['-version'], { timeout: 5000 }, (err, stdout) => {
      if (err) return resolve({ ok: false, detail: '找不到 ffmpeg' })
      const line = String(stdout).split('\n')[0] ?? ''
      resolve({ ok: true, detail: line.replace('ffmpeg version ', 'ffmpeg ') })
    })
  })
}

/**
 * Web 服务不会替插件路由鉴权，所以每个请求都要自己走一遍 Host/Origin 和登录凭证检查。
 * 拿不到鉴权服务时一律拒绝。
 */
export function requestRejection(ctx, req) {
  const connection = ctx.get('connection')
  if (typeof connection?.requestRejection !== 'function') return 403
  return connection.requestRejection({ headers: req.headers })
}

export const name = 'dsh-sound-picture-desk'

/**
 * 只观察不干预：万一进程真的崩了，至少留一份现场。
 * uncaughtExceptionMonitor 不改变退出行为，纯记录。
 * 同步写：monitor 回调返回后进程就会走默认退出，异步 fs / microtask 都来不及跑。
 */
function writeCrashLog(kind, payload) {
  try {
    const dir = join(dshHome(), 'sound-picture-desk')
    mkdirSync(dir, { recursive: true })
    appendFileSync(join(dir, 'crash.log'), `${new Date().toISOString()} ${kind} ${payload}\n`)
  } catch {
    // 记日志失败就算了，不能因为日志再出事
  }
}

let crashListener = null
function hookCrashLog() {
  if (crashListener) process.off('uncaughtExceptionMonitor', crashListener)
  const listener = (err, origin) => {
    writeCrashLog('uncaught', `${origin} | ${err?.stack || err?.message || String(err)}`)
  }
  crashListener = listener
  process.on('uncaughtExceptionMonitor', listener)
  return () => {
    if (crashListener !== listener) return
    process.off('uncaughtExceptionMonitor', listener)
    crashListener = null
  }
}

export default {
  inject: ['webServer', 'connection'],
  apply(ctx) {
    ctx.effect(() => hookCrashLog(), 'dsh-sound-picture-desk: crash log')
    const store = new Store()
    // 首次启动时把 story-video-pipeline 已配好的密钥接过来，省一次手工填写
    store.importLegacySecrets().catch(() => {})
    // 回收站里过期的项目顺手清掉；之后每小时再看一次
    purgeExpiredTrash(store).catch(() => {})
    ctx.effect(() => {
      const trashTimer = setInterval(() => { purgeExpiredTrash(store).catch(() => {}) }, 3600_000)
      if (typeof trashTimer.unref === 'function') trashTimer.unref()
      return () => clearInterval(trashTimer)
    }, 'dsh-sound-picture-desk: 回收站清理')
    ctx.effect(() => ctx.webServer.register({
      kind: 'prefix',
      path: '/sound-picture-desk',
      handler: async (req, res) => {
        try {
          const rejection = requestRejection(ctx, req)
          if (rejection) {
            json(res, rejection, { error: '未授权' })
            return
          }
          await route(ctx, store, req, res)
        } catch (err) {
          if (res.headersSent) {
            res.end()
            return
          }
          // route 主动标了 status 的错误照原样回；未预期异常只给通用文案，细节进日志
          if (err?.status) {
            json(res, err.status, { error: err.message })
            return
          }
          writeCrashLog('http-500', err?.stack || err?.message || String(err))
          console.error('[sound-picture-desk]', err)
          json(res, 500, { error: '服务器内部错误' })
        }
      },
    }), 'dsh-sound-picture-desk: /sound-picture-desk routes')
  },
}
