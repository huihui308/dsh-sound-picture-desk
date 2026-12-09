// 稿子体检：只读结构化字段，不调模型、不花钱。
//
// 为什么要有这一层：现在所有把关都在发布层（字数、时长、加权长度），稿子错了要等
// 成片之后才看见，而那时候返工 = 重配音 + 重出图 + 重渲染。把判据前移到稿子层，
// 成本是链式下降的。
//
// 同一套判据给三方用：界面（GET /sound-picture-desk/checks）、命令行
// （scripts/check.js）、agent（直接读 JSON）。所以这里只做纯函数，不碰文件、不碰网络。
import { RAW_TEXT_MAX, VISUAL_STYLES, chapterChars, expectedSegmentChars } from './script.js'

/** 判据版本：加了新规则就改它，方便对照「这条片子是按哪版标准体检的」。 */
export const CHECK_VERSION = '2026-11-30'

/** 每段字数相对目标字数的容差。旁白按 4.2 字/秒估算，超出这个区间基本会跟画面错位。 */
export const LENGTH_RATIO_MIN = 0.6
export const LENGTH_RATIO_MAX = 1.45

/** 成片估算时长与目标时长允许的偏差。 */
export const DURATION_RATIO = 0.25

/** 竖屏标题超过这个长度，手机上会被折成两行甚至截断。 */
export const TITLE_MAX = 22

/** 廉价营销词：历史片子里出现，读者第一反应是「营销号」。 */
const HYPE_WORDS = ['震惊', '惊天', '揭秘', '速看', '细思极恐', '未解之谜', '千古之谜', '史上最', '最伟大', '空前绝后', '无人能及', '永远的神']

/** 万能填充词：不是错，但会让旁白听起来像 AI 写的。 */
const FILLER_WORDS = ['众所周知', '毫无疑问', '不言而喻', '毋庸置疑', '不难看出']

/** 标题里有这些东西才算「有钩子」：数字、引语、悬念标点、转折词。 */
const HOOK_RE = /[0-9０-９]|[「」“”"'《》]|[：:？?！!]|却|竟|反而|为何|怎么|原来|一夜|三天|那年|最后一次/

const chars = value => [...String(value ?? '').trim()].length

function makeIssue(level, code, title, detail, extra = {}) {
  return { level, code, title, detail, ...extra }
}

/** 在文本里找词表命中，返回命中的词（去重、保序）。 */
function hits(text, words) {
  const found = []
  for (const word of words) {
    if (String(text ?? '').includes(word) && !found.includes(word)) found.push(word)
  }
  return found
}

/** 估算一段念出来要多久：有配音就认实测，没有就按字数（中文）或词数（英文）折算。 */
function secondsOf(segment, perSecond = 4.2, lengthOf = chars) {
  const audio = Number(segment?.audioSecs)
  if (Number.isFinite(audio) && audio > 0) return audio
  return lengthOf(segment?.text) / perSecond
}

function formatSecs(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return minutes ? `${minutes} 分 ${rest} 秒` : `${rest} 秒`
}

/**
 * 体检一个项目。
 * @param {object} item 项目（需要 segments / title / rawText / targetMinutes / settings / render）
 * @param {object} settings 生效设置（项目覆盖后的），只用 segmentSeconds
 * @returns {{version:string,itemId:string,title:string,checkedAt:string,ok:boolean,
 *   counts:{error:number,warn:number,info:number},issues:object[]}}
 */
export function runChecks(item, settings = {}) {
  const issues = []
  const push = (...args) => issues.push(makeIssue(...args))
  const segments = Array.isArray(item?.segments) ? item.segments : []
  const title = String(item?.title ?? '').trim()

  const segmentSeconds = Math.min(90, Math.max(12, Number(settings?.segmentSeconds) || 40))
  // 长解说的段是一章（60–120 秒），不能套短视频 260 字的总上限，否则每段都被判「拖长」
  const isLong = item?.format === 'long' || settings?.format === 'long'
  const language = item?.language === 'en' ? 'en' : 'zh'
  // 派生项目的段是每 4 镜打成的 TTS 段（约 20 秒），不是一整章；
  // 按章预算去量会 4–5 倍误报，得按镜头数 × 每镜目标秒数算。
  const derivedShared = item?.derivedMode === 'sharedShots'
  const perSecond = language === 'en' ? 2.6 : 4.2
  const lengthOf = language === 'en'
    ? value => String(value ?? '').trim().split(/\s+/).filter(Boolean).length
    : value => chars(value)
  const unit = language === 'en' ? '词' : '字'
  const shotPlan = Array.isArray(item?.shotPlan) ? item.shotPlan : []
  const expectedFor = segment => {
    if (derivedShared && Array.isArray(segment?.shots) && segment.shots.length) {
      const secs = segment.shots.reduce((sum, shot) => {
        const hit = shotPlan.find(row => row.imagePath && row.imagePath === shot.imagePath)
        return sum + (Number(hit?.targetSeconds) || 5)
      }, 0)
      return Math.max(1, Math.round(secs * perSecond))
    }
    if (isLong) return chapterChars(segmentSeconds, language)
    return language === 'en' ? Math.max(1, Math.round(segmentSeconds * perSecond)) : expectedSegmentChars(segmentSeconds)
  }
  // 一句一镜时长解说：画面描述在句层，段上没有 imagePrompt 是正常的
  const sentenceMode = (settings?.shotMode ?? item?.settings?.shotMode) === 'sentence'

  // ── 结构 ────────────────────────────────────────────────────────────────
  // 冷开场是长解说对齐那批点赞视频的关键：没有它，前 20–30 秒直接进第一章
  if (isLong && item?.outline && !item.outline.coldOpen) {
    push('info', 'cold-open-missing', '没有冷开场',
      '长解说的前 20–30 秒会直接进第一章；你点赞的那批片子通常先给一个独立的钩子。',
      { hint: '在大纲页点「添加冷开场」（2–4 条 beats、20–30 秒），或重新生成大纲。' })
  }
  // 插画风格最怕逐句提示词写进写实细节：模型会把「50mm/景深/明暗比/木纹」
  // 当成媒介指令，把平涂画成半写实。只提示，不自动改稿。
  const styleId = settings?.visualStyle ?? item?.settings?.visualStyle
  const styleRow = VISUAL_STYLES[styleId]
  if (styleRow?.lock) {
    const prompts = []
    for (const segment of segments) {
      for (const shot of segment?.shots ?? []) {
        if (shot?.prompt) prompts.push(String(shot.prompt))
      }
    }
    const photoTerms = /(?:\d+\s*mm|景深|虚化|明暗比|暗部细节|毛孔|皮肤纹理|电影感|胶片颗粒|木纹|石纹|反光|尘埃|体积光)/i
    const risky = prompts.filter(text => photoTerms.test(text) || text.length > 320)
    if (risky.length) {
      push('info', 'style-drift', '提示词可能把插画带成半写实',
        `${risky.length}/${prompts.length} 句提示词带写实细节或超过 320 字。`,
        { hint: '去「分镜图」页生成风格板；或把提示词压到 220 字内，删掉镜头毫米数、明暗比、木纹/反光/尘埃。' })
    }
  }

  // 派生项目是按「源段属于哪一章」分组的；源段 chapter 丢了就会全并到第 1 章，
  // 章节时间轴只剩一条，几百镜的片子看起来像没有结构。
  if (derivedShared && segments.length > 1 && (item?.outline?.chapters?.length ?? 0) > 1) {
    const titles = new Set(segments.map(row => String(row?.chapter ?? '').trim()).filter(Boolean))
    if (titles.size <= 1) {
      push('warn', 'chapter-collapse', '派生项目的章节全并到一章',
        `大纲有 ${item.outline.chapters.length} 章，但 ${segments.length} 段只标了 ${titles.size || 0} 个章节名。`,
        { hint: '回源项目确认每段有 chapter，再重新派生；或在大纲页保存一次后重新派生。' })
    }
  }

  // ── 材料 ────────────────────────────────────────────────────────────────
  const rawText = String(item?.rawText ?? '').trim()
  const references = Array.isArray(item?.references) ? item.references : []
  if (!segments.length && !rawText && !references.length) {
    push('info', 'material-none', '还没有材料',
      '主题可以只填一句话，但历史细节会靠模型记忆补，容易「看起来对、细节错」。',
      { hint: '把能查到的资料贴进「原始材料」，或至少附一条参考视频。' })
  } else if (!rawText && !references.length) {
    push('info', 'material-none', '写稿没有投材料',
      '这次写稿只给了主题，模型只能凭记忆写，人名、年份、数字都可能编。',
      { hint: '写稿前贴一段原始材料，成片后抽查数字与年份。' })
  }
  if (chars(rawText) > RAW_TEXT_MAX) {
    push('info', 'material-truncated', '材料超过写稿上限',
      `现在 ${chars(rawText)} 字，只有前 ${RAW_TEXT_MAX} 字会进 prompt，后面的用不上。`,
      { hint: '把最重要的部分放到最前面，或删到 24000 字以内。' })
  }

  // ── 稿子 ────────────────────────────────────────────────────────────────
  if (!segments.length) {
    push('warn', 'script-empty', '还没有稿子', '先写稿，体检才有东西可查。')
  }

  segments.forEach((segment, index) => {
    const no = index + 1
    const text = String(segment?.text ?? '').trim()
    const where = { segmentId: segment?.id, segmentIdx: index, segmentNo: no }

    if (!text) {
      push('error', 'segment-empty', `第 ${no} 段没有旁白`, '这一段念不出来，成片会缺一段声音。',
        { ...where, hint: '补上旁白，或在稿子页删掉这一段。' })
    } else {
      const expected = expectedFor(segment)
      const actual = lengthOf(text)
      const ratio = expected ? actual / expected : 1
      // 长解说里的短钩子/过渡段是刻意写短的（例如冷开场、段间提问）。
      // 只要已经配音且语速在正常区间，就不该拿「每段 90 秒」去判它缺字。
      const audioSecs = Number(segment?.audioSecs) || 0
      const spokenPerSec = audioSecs > 0 ? actual / audioSecs : 0
      const paceMin = language === 'en' ? 1.4 : 3.0
      const paceMax = language === 'en' ? 3.2 : 6.5
      const paced = audioSecs > 0 && spokenPerSec >= paceMin && spokenPerSec <= paceMax
      if (!paced && (ratio < LENGTH_RATIO_MIN || ratio > LENGTH_RATIO_MAX)) {
        const short = ratio < LENGTH_RATIO_MIN
        push('warn', 'segment-length', `第 ${no} 段字数对不上段长`,
          `${actual} ${unit}，约 ${formatSecs(actual / perSecond)}；目标约 ${expected} ${unit}。` +
          (short ? '这段会提前念完，画面还没换。' : '这段会拖长，画面在这一镜里停太久。'),
          { ...where, hint: short ? '补一点细节到目标字数。' : '删掉枝节，或把段长调到 30/40 秒。' })
      }
    }

    if (!sentenceMode && !String(segment?.imagePrompt ?? '').trim() && !segment?.imagePath) {
      push('warn', 'image-prompt', `第 ${no} 段没有画面描述`, '出图时会拿旁白前 400 字兜底，画出来的东西多半不对。',
        { ...where, hint: '在分镜图页补一句「谁、在哪、在做什么」。' })
    }

    const hype = hits(text, HYPE_WORDS)
    if (hype.length) {
      push('warn', 'hype-word', `第 ${no} 段有营销词`, `「${hype.join('」「')}」会让片子像营销号。`,
        { ...where, hint: '换成具体的人、数字或动作。' })
    }
    const filler = hits(text, FILLER_WORDS)
    if (filler.length) {
      push('info', 'filler-word', `第 ${no} 段有填充词`, `「${filler.join('」「')}」删掉不影响意思，念起来更像人写的。`,
        { ...where })
    }
  })

  // ── 时长 ────────────────────────────────────────────────────────────────
  if (segments.length) {
    const target = Math.max(1, Number(item?.targetMinutes) || 5) * 60
    // 有实测音频就按实测；没有就按字数估。成片已存在时直接认成片时长。
    const estimated = segments.reduce((sum, row) => sum + secondsOf(row, perSecond, lengthOf), 0)
    const actual = Number(item?.render?.secs) > 0 ? Number(item.render.secs) : estimated
    const diff = Math.abs(actual - target) / target
    if (diff > DURATION_RATIO) {
      push('warn', 'duration', '片长与目标差得多',
        `目标 ${formatSecs(target)}，现在约 ${formatSecs(actual)}（差 ${Math.round(diff * 100)}%）。`,
        { hint: actual < target ? '加段或把每段写长一点。' : '砍段或压缩每段。' })
    }
  }

  // 长解说只有旁白会显得干；点赞的参考片通常全程有一条低音量音乐床。
  if (isLong && !String(settings?.bgm ?? '').trim()) {
    push('info', 'no-bgm', '长解说没有背景音乐',
      '整片只有旁白，和参考片比会显得干；音乐床能托住长段的节奏。',
      { hint: '把 mp3 放到 $DSH_HOME/sound-picture-desk/assets/bgm/，在设置里选一条，旁白会自动压低音乐。' })
  }

  // ── 标题 ────────────────────────────────────────────────────────────────
  if (title) {
    const length = chars(title)
    // 长解说标题是横屏 YouTube 列表里的一行，能放 40 字上下；竖屏才卡 22 字
    const titleMax = isLong ? 45 : TITLE_MAX
    if (length > titleMax) {
      push('warn', 'title-long', '标题偏长',
        `${length} 字，${isLong ? '横屏标题建议' : '竖屏列表里会折行或被截断（建议'} ${titleMax} 字以内）。`,
        { hint: '把背景信息挪进角度，标题只留冲突或结果。' })
    }
    if (!HOOK_RE.test(title)) {
      push('info', 'title-hook', '标题里没有钩子',
        '没有数字、引语、悬念或转折，点开率会吃亏。',
        { hint: '试「数字 + 反差」：22 岁即位，26 岁退位。' })
    }
    const hype = hits(title, HYPE_WORDS)
    if (hype.length) {
      push('warn', 'hype-word', '标题有营销词', `「${hype.join('」「')}」会让片子像营销号。`,
        { hint: '换成具体的人、数字或动作。' })
    }
  }

  // 一次最多展示 60 条，但统计必须按全量算：截断只影响展示，
  // 不能让第 61 条之后的 error 被丢掉，界面与命令行据此误判为通过。
  const counts = { error: 0, warn: 0, info: 0 }
  for (const row of issues) counts[row.level] += 1
  // 只有超过展示上限才按严重度稳定排序：这样被丢掉的只会是最低级别问题，
  // 同级保持产生顺序；不到上限时保持原有展示顺序，不打扰用户的阅读习惯。
  const order = { error: 0, warn: 1, info: 2 }
  const kept = issues.length > 60
    ? [...issues].sort((a, b) => order[a.level] - order[b.level]).slice(0, 60)
    : issues
  return {
    version: CHECK_VERSION,
    itemId: String(item?.id ?? ''),
    title,
    checkedAt: new Date().toISOString(),
    ok: counts.error === 0,
    counts,
    issues: kept,
  }
}

/** 一句话结论，给界面标题和 CLI 收尾共用。 */
export function summarize(result) {
  if (!result) return ''
  const { error, warn, info } = result.counts
  if (!error && !warn && !info) return '没发现问题'
  const parts = []
  if (error) parts.push(`${error} 处错误`)
  if (warn) parts.push(`${warn} 处提醒`)
  if (info) parts.push(`${info} 条建议`)
  return parts.join(' · ')
}
