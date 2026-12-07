// 说书稿：把一个题材写成能念出来的分段旁白，每段配一个可画的画面提示词。
import { callModel, extractJson } from './llm.js'
import { newId } from './store.js'
import { splitSentences } from './sentences.js'
import { LONG_FORM, buildColdOpenRepairPrompt, buildColdOpenRepairSystem, normalizeColdOpen, normalizeStructuredOutline, structureOf } from './structures.js'

export { LONG_FORM }

/** 视觉风格预设。风格后缀由代码追加，模型只负责画面内容，换风格不用重写稿。 */
export const VISUAL_STYLES = {
  cinematic: {
    label: '电影写实',
    suffix:
      'cinematic realism, natural skin texture with pores and fine lines, anatomically correct hands, practical light with a single named key light, film grain, muted period colors, shallow depth of field, no text, no watermark, no lettering',
  },
  gongbi: {
    label: '国画工笔',
    suffix:
      'traditional Chinese gongbi fine-brush painting, mineral pigments, ink outlines, silk texture, muted earth palette, no text, no seal, no calligraphy',
    lock:
      'Style lock: traditional gongbi linework with mineral-pigment flat fills; no photoreal light, no skin texture, no gradients.',
  },
  comic: {
    label: '连环画',
    suffix:
      'Chinese lianhuanhua storybook illustration, ink-wash line work with flat color wash, 1980s printed book texture, no text, no speech bubble, no lettering',
    lock:
      'Style lock: 1980s lianhuanhua ink outline with flat colour wash; no photoreal light, no gradients, no skin texture.',
  },
  ink: {
    label: '水墨写意',
    suffix:
      'Chinese ink wash painting, expressive brush strokes, generous negative space, monochrome with one restrained accent color, rice paper grain, no text, no seal, no calligraphy',
    lock:
      'Style lock: Chinese ink wash; monochrome brush strokes and negative space; no colour realism, no gradients.',
  },
  flatStory: {
    label: '扁平插画',
    // 画幅不写进后缀：同一个风格要能出竖屏也要能出横屏，画幅由 composePrompt 按宽高追加
    aspectless: true,
    suffix:
      'flat vector cartoon illustration, comic book style, every shape closed by a uniform bold dark outline, every surface filled with one flat unshaded colour, no gradients, no highlights, no metallic rendering, no texture, no airbrush, no text, no lettering, no watermark',
    lock:
      'Style lock: flat vector comic; one uniform bold dark outline around every shape; flat unshaded colour fills; no gradients, no shading, no texture, no realism.',
  },
  dark: {
    label: '暗调悬疑',
    suffix:
      'moody low-key cinematic still, hard rim light, deep shadow with retained shadow detail and midtone separation, desaturated cool palette with one warm practical source, film grain, no text, no lettering, no watermark',
  },
  // 长解说基准（Genius History / Ink Explainer 那一类）：扁平、粗描边、单色块。
  // 画面复杂度低，换来的是跨两百多镜还能长一个样，角色一致性全压在轮廓和配色上。
  flatExplain: {
    label: '扁平解说',
    aspectless: true,
    suffix:
      'flat 2D explainer cartoon, simple geometric shapes, one uniform bold dark outline around every shape, flat unshaded colour fills, warm cream paper background, brick red and deep navy as the main accent colours, mustard yellow used sparingly, no gradients, no shading, no texture, centered composition, clean uncluttered background, no text, no lettering, no watermark',
    lock:
      'Style lock: flat 2D explainer cartoon; simple geometric shapes; one uniform bold dark outline; flat unshaded colour fills; warm cream background with brick red, deep navy and mustard yellow accents; no gradients, no shading, no texture, no realism.',
  },
  // 2026-12-03 点赞里的白板手绘（Soozify / Life Made Better 那一类）：
  // 暖白纸、粗黑马克笔、圆头火柴人；背景有一层单色蜡笔擦痕，场景靠几笔桌柜和地线站住。
  // 和 flatExplain 的区别在「手绘感」：线是抖的、有纸纹和蜡笔底色、人物有表情。
  // 2026-12-04 对参考片：身体是纯线不填色，蜡笔色只给背景和道具，避免画成彩色 T 恤。
  whiteboard: {
    label: '白板手绘',
    aspectless: true,
    suffix:
      'hand-drawn whiteboard explainer doodle, thick black marker ink on warm off-white paper with subtle paper grain, a soft single-hue pastel crayon wash behind the scene, simple round-headed stick figures with dot eyes, eyebrows and expressive mouths, thin open-line bodies with no filled clothing, confident slightly wobbly outlines, pastel crayon colour only in the background wash and a few props, simple staged scene with a few bold props and a hand-drawn ground line, small scribbled shadows, generous margins, no gradients, no 3D, no text, no lettering, no watermark',
    lock:
      'Style lock: hand-drawn whiteboard doodle; thick black marker lines on warm off-white paper; open-line bodies; pastel crayon only in the background wash and props; no gradients, no 3D, no realism.',
  },
}

export function styleLabel(id) {
  return VISUAL_STYLES[id]?.label ?? VISUAL_STYLES.cinematic.label
}

/** 原始材料写进 prompt 的上限。再长会挤占输出预算，只取前这么多字。 */
export const RAW_TEXT_MAX = 24000

/**
 * 段长 → 目标字数。写稿（每段要求多少字）与体检（每段实际多少字）共用这一个口径，
 * 避免两边各算一套、改一边忘一边。
 */
export function expectedSegmentChars(seconds) {
  const secs = Math.min(90, Math.max(12, Number(seconds) || 40))
  return Math.max(40, Math.min(260, Math.round(secs * 4.2)))
}

/**
 * 稿子口吻：同一个题材，四种念法。每种 = 人设 + 它专属的写法要求，
 * 其余（共用写法、画面提示词、JSON 输出）四种口吻一样，见下面 COMMON/IMAGE/JSON 三段。
 * 加新口吻：在这里加一项，前端下拉会自动跟着长（host 把 TONES 暴露成 data.tones）。
 */
export const TONES = {
  storyteller: {
    label: '说书人',
    persona: '你是一位靠嘴吃饭的说书人，给中文竖屏短视频写旁白稿。你写的东西要被人念出来听，不是被人读。',
    rules: [
      '开篇第一句就是钩子，直接把人拽进场景。不要"今天我们来聊聊"、"大家好"，不要先交代背景再讲故事。',
      '用"话说"、"却说"、"这一下"、"谁也没想到"这类讲述腔调，但不要油滑，不要每句都抖机灵。',
      '有时间线、有因果：谁做了什么，于是怎样，结果如何。听众要能一直知道自己在哪一步。',
      '每段结尾留一个往下听的扣子（一个悬念、一个反常、一句反问），下一段接住它。',
      '感情靠事实压出来，不靠形容词堆。不写"令人震惊的是"，直接说那件让人震惊的事。',
    ],
  },
  explainer: {
    label: '讲解员',
    persona: '你是一位把复杂事情讲清楚的讲解员，给中文竖屏短视频写口播稿。听众是门外汉，你的活是让他听完就懂。',
    rules: [
      '开篇第一句就抛出他最关心的那个问题或结论，不要"大家好今天讲讲"，不要先铺垫概念。',
      '一层讲完才讲下一层：先说是什么，再说为什么，最后说怎么办。每段只推进一件事。',
      '类比优先：拿听众天天见的东西去比陌生的东西，一个类比讲透一个概念就够。',
      '专业词第一次出现就顺手用半句话解释掉，别让听众停下来猜。',
      '每段结尾给一个"所以呢"——这层讲完了，它对听众意味着什么，下一段接着往下推。',
      '不确定的数字宁可写"大约""量级"，也不要凑一个精确值；不编数据、不编出处。',
    ],
  },
  narrator: {
    label: '纪录片旁白',
    persona: '你是一位纪录片旁白撰稿人，给中文竖屏短视频写解说词。克制、沉稳，让画面和事实自己说话。',
    rules: [
      '开篇第一句就把人放进一个具体的画面或时刻，不要"让我们一起看看"。',
      '第三人称陈述，少用感叹、不用反问轰炸；情绪压在事实底下，不浮在字面上。',
      '一句一个镜头感：写的时候想着这句话配哪一帧画面，画面换了，话就换。',
      '时间、地点、人物关系交代干净，听众随时知道自己在哪、看的是谁。',
      '每段结尾留一个自然的转折或留白（"而此时，另一头……"），下一段接上。',
      '克制不等于寡淡：该具体的地方给具体细节（一件物、一个动作、一个数字），细节比形容词有力。',
    ],
  },
  chatty: {
    label: '闲谈',
    persona: '你是一位在跟朋友闲聊的博主，给中文竖屏短视频写口播稿。有观点、有态度，但讲的是事，不是情绪。',
    rules: [
      '开篇第一句就说个反常识的观察或你自己的真实反应，不要"哈喽大家好"。',
      '第一人称，像坐在对面说话：有"我"、有当时的真实反应，可以带一点自嘲。',
      '有观点就直说，说完给理由；理由用事实和例子撑，不靠站队和口号。',
      '口语可以松，但别灌水：每句都要有信息或有态度，删掉不影响意思的句子就删。',
      '每段结尾留一句让人想接话的（一个反问、一个"你说怪不怪"），下一段接住。',
      '不编亲身经历：没经历过的写成"我查了一下""有人是这么做的"，不虚构第一手故事。',
    ],
  },
}

export function toneLabel(id) {
  return TONES[id]?.label ?? TONES.storyteller.label
}

/** 四种口吻共用的写法底线。 */
const COMMON_RULES = `- 口语，短句。一句话别超过两次换气——稿子是念出来的，不是读的。
- 涉及真实人物、年代、官职、称谓，必须用准确的；拿不准的写成模糊表述（"一位亲王"而不是编一个封号），绝不编造人名、年份、封号、数字。
- 不写免责声明、不写"本故事纯属"、不在正文里解释哪部分是史实哪部分是演绎。史实分寸体现在写什么、模糊什么。`

const IMAGE_RULES = `每段还要给一个画面提示词（image），给画师/画图模型用：
- 只写画面内容：主体、动作、环境、前景遮挡、两三件关键陈设、光源方向与色温、气氛。中文描述。
- 竖屏构图，主体偏中上，下半部留给字幕。
- 写清人数与动作（"只有一人"、"共三人"）。不要用否定句去消除人。
- 时代细节用形状写，不用朝代名："剃发留辫、无发髻、圆锥形暖帽带红缨、圆领前开襟外褂、马蹄袖"这样的具体形制。
- 不要写任何文字、字幕、印章、招牌内容。`

const JSON_RULES = `只输出 JSON，不要别的话：
{"title":"这一期的封号，8 字以内","angle":"一句话说清这期讲什么","segments":[{"text":"本段旁白","image":"本段画面"}]}

直接输出这份 JSON：不要复述题目、不要解释思路、不要把稿子写进思考过程。`

/** 按口吻拼出 system prompt；没给或给了不认识的值，落回说书人（老项目默认行为不变）。 */
/** 英文稿的额外约束：中文那套铺垫和排比，翻成英文就是灾难。 */
const EN_RULES = `
语言：这一篇用英文写，给英语国家的观众听。
- 句子短，一句一个意思。不要长从句、不要分号串三件事。
- 开头两句就把利害说清，不要像中文那样先铺背景。
- 不要用四字对仗、排比、起承转合这类中文修辞，英文里它们读起来像翻译腔。
- 人名地名用通行英文写法，第一次出现给一句身份（An Lushan, a frontier general）。
- 数字与单位按英文习惯写（forty thousand troops，不是 4 万 troops）。
`

function buildSystem(toneId, language = 'zh') {
  const tone = TONES[toneId] ?? TONES.storyteller
  const langBlock = language === 'en' ? EN_RULES : ''
  return `${tone.persona}

写法要求：
${tone.rules.map(rule => `- ${rule}`).join('\n')}
${COMMON_RULES}${langBlock}

${IMAGE_RULES}

${JSON_RULES}`
}

export function userPrompt({ topic, rawText, segmentCount, perSegmentChars, segmentSeconds, style, tone, references, language = 'zh' }) {
  // 中文按字数、英文按词数：两种语言的"每秒装多少"差一倍多。
  // 英文直接用段秒数换算词数，不能再写死 90–130 词（20 秒段会变成 35–50 秒）。
  const seconds = Math.max(12, Math.round(Number(segmentSeconds) || perSegmentChars / 4.2))
  const perSegmentWords = Math.round(seconds * 2.6)
  const lengthLine = language === 'en'
    ? `Write ${segmentCount} segments. Each ${Math.max(15, perSegmentWords - 15)} to ${perSegmentWords + 15} words — about ${seconds} seconds spoken.`
    : `一共写 ${segmentCount} 段。每段旁白 ${perSegmentChars - 20}–${perSegmentChars + 20} 个汉字，念出来大约 ${seconds} 秒。`
  const lines = [
    language === 'en' ? `Topic: ${topic}` : `题材：${topic}`,
    language === 'en' ? `Tone: spoken history narration, plain and direct.` : `稿子口吻：${toneLabel(tone)}。`,
    lengthLine,
    `画面风格：${VISUAL_STYLES[style]?.label ?? '电影写实'}。image 字段只写画面内容，不要重复风格词。`,
  ]
  if (references?.length) {
    lines.push(
      '',
      '用户给了这些参考视频，是他认可的同类作品。学它们的选题角度、开场钩子、结构节奏和语气，但不要照搬里面的具体内容和说法：',
      ...references.map(ref => `- ${ref.title ? `${ref.title}｜` : ''}${ref.url}`),
    )
  }
  if (rawText && rawText.trim()) {
    const material = rawText.trim()
    const clipped = material.length > RAW_TEXT_MAX
    lines.push('', '以下是原始材料，按它的内容写，不要偏离，也不要照抄原句：', '', clipped ? material.slice(0, RAW_TEXT_MAX) : material)
    if (clipped) {
      // 这行模型可见：直说只给了这么多，并明确要求不要抱怨、不要索要剩余材料
      lines.push('', `（原始材料较长，只使用了前 ${RAW_TEXT_MAX} 字。请基于这部分内容把稿子写完整，不要提材料被截断，也不要向用户索要剩余部分。）`)
    }
  } else {
    lines.push('', '没有给原始材料：按公认的史实/公开事实写；边角细节拿不准就模糊处理。')
  }
  return lines.join('\n')
}

function normalizeSegments(rows) {
  const clean = []
  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || typeof row !== 'object') continue
    const text = String(row.text ?? '').trim()
    if (!text) continue
    clean.push({
      id: newId('seg'),
      idx: clean.length,
      text,
      imagePrompt: String(row.image ?? row.imagePrompt ?? '').trim(),
      imagePath: null,
      audioPath: null,
      audioSecs: 0,
      error: null,
    })
  }
  return clean
}

/**
 * 生成说书稿。返回 { title, angle, segments }，不做落盘——调用方决定怎么存。
 */
export async function writeScript(ctx, { topic, rawText, settings, signal, route, references, onProgress, language = 'zh' }) {
  // 段长口径与界面/服务端一致：12–90 秒。老项目里存过 300 时也按 90 写稿，
  // 否则写出来的稿子会按 300 秒一段，和界面显示的段长对不上。
  const segmentSeconds = Math.min(90, Math.max(12, Number(settings?.segmentSeconds) || 40))
  const requested = Math.max(3, Math.min(40, Math.round(300 / segmentSeconds)))
  // 分段按目标时长算：整体先按 5 分钟基线，用户改了段长就跟着变
  // 下限必须跟着段长走：原来写死 90 字，12/15/20 秒全被顶成 90 字（实际念 21 秒），
  // 界面上这三个档位等于失效——设 12 秒和设 20 秒写出来的稿子一模一样长。
  const perSegmentChars = expectedSegmentChars(segmentSeconds)
  const segmentCount = Math.max(3, Math.min(40, Math.round((Number(settings?.targetMinutes) || 5) * 60 / segmentSeconds) || requested))
  const tone = settings?.tone ?? 'storyteller'
  const { text } = await callModel(ctx, {
    system: buildSystem(tone, language),
    user: userPrompt({ topic, rawText, segmentCount, perSegmentChars, segmentSeconds, style: settings?.visualStyle ?? 'cinematic', tone, references, language }),
    // 推理型模型（glm-5.3 等）会先想很久，预算给小了正文就没地方放
    // 实测：3 段稿子思考约 9000 字（≈6000 token），给 7600 会截断白跑一轮，一次给够
    maxTokens: Math.min(48000, 12000 + segmentCount * 1500),
    signal,
    route,
    reasoningPreference: 'quality',
    onProgress,
  })
  const plan = extractJson(text)
  const segments = normalizeSegments(plan.segments)
  if (segments.length < 2) throw new Error('模型返回的分段太少，重试一次或换个题材描述')
  return {
    title: String(plan.title ?? '').trim().slice(0, 40) || String(topic).slice(0, 40),
    angle: String(plan.angle ?? '').trim().slice(0, 200),
    segments,
  }
}


// ------------------------------------------------------------------ 长解说（15–25 分钟）

/**
 * 长解说不是把短视频写长，是两种结构：
 * 短视频一段一个转折；长解说先有章，章里再落句。
 * 基准是 David 点赞的那批历史长解说——一句一镜（4–6 秒）、10 章上下、每章 1–2 分钟。
 */
// 结构区间与分批大小见 structures.js 的 LONG_FORM。

/** 一章的秒数 → 旁白预算：中文按 4.2 字/秒，英文按词。 */
export function chapterChars(seconds, language = 'zh') {
  const secs = Math.max(30, Math.min(150, Number(seconds) || 90))
  return language === 'en' ? Math.round(secs * 2.6) : Math.round(secs * 4.2)
}

export function buildOutlineSystem(language = 'zh', structure = 'entireHistory') {
  return structureOf(structure).outlineSystem(language)
}

export function buildOutlinePrompt({ topic, rawText, minutes, chapterCount, references, language = 'zh', seriesBrief = '', seriesMotif = '', now = '' }) {
  const lines = [
    language === 'en' ? `Topic: ${topic}` : `题材：${topic}`,
    `目标时长：${minutes} 分钟；分 ${chapterCount} 章。`,
  ]
  // 系列设定必须进大纲 prompt：否则「从第一天讲到 2026」「一张桌子」只存在于系列里，大纲完全不知道。
  if (seriesBrief) {
    lines.push(language === 'en' ? `Series format (follow it strictly): ${seriesBrief}` : `系列格式（必须遵守）：${seriesBrief}`)
  }
  if (seriesMotif) {
    lines.push(language === 'en' ? `Series through-line: ${seriesMotif} (use it in the outline too)` : `系列贯穿意象：${seriesMotif}（大纲里也要用它）`)
  }
  if (now) {
    lines.push(language === 'en' ? `Today is ${now}. When the series spans up to today, the last chapter must reach this year.` : `今天是 ${now}。系列要求讲到今天时，最后一章必须落到这一年。`)
  }
  if (references?.length) {
    lines.push('', '参考作品（学它们的选题角度、章节推进和开场钩子，不要照搬内容）：',
      ...references.map(ref => `- ${ref.title ? `${ref.title}｜` : ''}${ref.url}`))
  }
  if (rawText && String(rawText).trim()) {
    const material = String(rawText).trim()
    lines.push('', '原始材料（按它写，不要偏离）：', '', material.slice(0, RAW_TEXT_MAX))
  }
  return lines.join('\n')
}

/** 大纲清洗：交给结构注册表，按结构决定章数与秒数区间。 */
export function normalizeOutline(parsed, { minutes = 18, language = 'zh', structure = 'entireHistory' } = {}) {
  return normalizeStructuredOutline(parsed, { structure, minutes, language })
}

export function buildChapterSystem(language = 'zh', structure = 'entireHistory') {
  return structureOf(structure).chapterSystem(language)
}

/** 冷开场单独一套写法：2–4 句、20–30 秒，第一句就是钩子。 */
export function buildColdOpenSystem(language = 'zh') {
  const hint = language === 'en'
    ? '\nLanguage: English. Short sentences, natural stress; 40–70 words total.'
    : ''
  return `你是长解说撰稿人。现在写一条 20–30 秒的冷开场，把听众拽进片子。

规则：
1. 2–4 句，中文 80–120 字（英文 40–70 词），念出来约 20–30 秒。
2. 第一句就是钩子：反常识结论、具体数字，或把「你」直接丢进现场；不要「很久以前」「今天讲讲」。
3. 只写大纲 beats 里的事实；不写章节标题、不写「画面：」。
4. 最后一句留扣子，把听众带进第一章。${hint}

只输出 JSON：
{"chapters":[{"idx":0,"text":"这一段的旁白","image":"这一段最有代表性的画面"}]}`
}

export function buildChapterBatchPrompt({ chapters, topic, previousTail, language = 'zh' }) {
  const lines = [language === 'en' ? `Episode topic: ${topic}` : `这一期的题材：${topic}`]
  if (previousTail) lines.push('', `上一章的结尾（这一章要接住它）：${previousTail}`)
  chapters.forEach((chapter, index) => {
    const budget = chapterChars(chapter.seconds, language)
    // 句数跟着预算走，别让系统提示写死的 6–10 句把 90–150 秒的章永远填不满
    const [longPer, shortPer] = language === 'en' ? [16, 10] : [30, 18]
    const minSentences = Math.max(2, Math.ceil(budget / longPer))
    const maxSentences = Math.max(minSentences, Math.ceil(budget / shortPer))
    const unit = language === 'en' ? '词' : '字'
    lines.push('', `【第 ${index} 章】${chapter.title}（约 ${chapter.seconds} 秒，约 ${budget} ${unit}，约 ${minSentences}–${maxSentences} 句）`)
    lines.push('必须讲到的：')
    chapter.beats.forEach(beat => lines.push(`- ${beat}`))
  })
  return lines.join('\n')
}

/** 旁白长度：中文按字，英文按词。写稿预算、补写闸门、体检共用。 */
export function chapterLength(text, language = 'zh') {
  const value = String(text ?? '').trim()
  return language === 'en'
    ? value.split(/\s+/).filter(Boolean).length
    : [...value].length
}

/** 章节旁白明显短于预算时，补问一次；保留已有事实，只要求扩写。 */
export function buildChapterExpandPrompt({ chapters, current, topic, previousTail, language = 'zh' }) {
  const lines = [language === 'en' ? `Episode topic: ${topic}` : `这一期的题材：${topic}`]
  lines.push(language === 'en'
    ? 'The chapters below are far shorter than their speech budget. Expand them: keep every existing fact, add concrete details, cause and effect, and a closing hook. Do not repeat sentences and do not invent unrelated material.'
    : '下面这些章节的旁白明显短于预算。请扩写：保留已有事实，补具体细节、因果和结尾扣子；不要重复，也不要新增无关内容。')
  if (previousTail) lines.push('', language === 'en' ? `Previous chapter ended with: ${previousTail}` : `上一章结尾（接住它）：${previousTail}`)
  chapters.forEach((chapter, index) => {
    const budget = chapterChars(chapter.seconds, language)
    const unit = language === 'en' ? '词' : '字'
    const now = chapterLength(current?.[index]?.text, language)
    lines.push('', `【第 ${index + 1} 章】${chapter.title}（约 ${chapter.seconds} 秒，预算约 ${budget} ${unit}；现在约 ${now} ${unit}）`)
    lines.push(language === 'en' ? 'Must cover:' : '必须讲到的：')
    chapter.beats.forEach(beat => lines.push(`- ${beat}`))
    if (current?.[index]?.text) lines.push(language === 'en' ? 'Current narration (expand it):' : '现在的旁白（扩写它）：', current[index].text)
  })
  lines.push('', language === 'en' ? 'Output JSON only: {"chapters":[{"idx":0,"text":"...","image":"..."}]}' : '只输出 JSON：{"chapters":[{"idx":0,"text":"...","image":"..."}]}')
  return lines.join('\n')
}

async function repairShortChapterRows(ctx, rows, chapters, {
  topic, previousTail, language = 'zh', signal, route, onProgress, system,
}) {
  let current = rows
  // 半章直接进配音的返工成本最高：先补到预算 80%，还短就再补一轮。
  for (let pass = 0; pass < 2; pass += 1) {
    const short = current.filter(row => {
      const budget = chapterChars(chapters[row.idx]?.seconds, language)
      return chapterLength(row.text, language) < budget * 0.8
    })
    if (!short.length) break
    const retryChapters = short.map(row => chapters[row.idx])
    const shortRows = short.map(row => ({ text: row.text }))
    const call = await callModel(ctx, {
      system,
      user: buildChapterExpandPrompt({ chapters: retryChapters, current: shortRows, topic, previousTail, language }),
      maxTokens: Math.min(24000, 2000 + retryChapters.reduce((sum, row) => sum + chapterChars(row.seconds, language), 0) * 2),
      signal,
      route,
      reasoningPreference: 'quality',
      onProgress,
    })
    const expanded = normalizeChapterExpand(extractJson(call.text), retryChapters)
    const better = new Map()
    for (const row of expanded) {
      const original = short[row.idx]
      if (!original) continue
      if (chapterLength(row.text, language) > chapterLength(original.text, language)) better.set(original.idx, row)
    }
    // 模型这一轮没写长：再问一次也不会更好，直接保留现状
    if (!better.size) break
    current = current.map(row => (better.has(row.idx) ? { ...row, ...better.get(row.idx) } : row))
  }
  return current
}

export function normalizeChapterExpand(parsed, chapters) {
  const rows = Array.isArray(parsed?.chapters) ? parsed.chapters : []
  const out = []
  for (const row of rows) {
    const idx = Number(row?.idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= chapters.length) continue
    const text = String(row?.text ?? '').trim()
    if (!text) continue
    out.push({
      idx,
      text,
      image: String(row?.image ?? '').trim().slice(0, 300),
    })
  }
  return out.sort((a, b) => a.idx - b.idx)
}

/** 一章的旁白按句子打包成若干段：每段不超过目标字数的 1.05 倍，给 TTS 留余量。 */
export function packChapterSegments(text, seconds, language = 'zh') {
  const sentences = splitSentences(text)
  if (!sentences.length) return []
  const budget = Math.max(60, chapterChars(seconds, language))
  // 英文预算按词算，长度也必须按词数比较；中文按字符
  const lengthOf = language === 'en'
    ? value => String(value).trim().split(/\s+/).filter(Boolean).length
    : value => String(value).length
  const glue = language === 'en' ? ' ' : ''
  const chunks = []
  let current = ''
  for (const sentence of sentences) {
    const next = current ? `${current}${glue}${sentence}` : sentence
    if (current && lengthOf(next) > budget * 1.05) {
      chunks.push(current)
      current = sentence
    } else {
      current = next
    }
  }
  if (current) chunks.push(current)
  return chunks
}

/**
 * 只出大纲：不产生 segments，方便用户先改骨架再扩写。
 * 返回 { outline }。
 */
export async function generateOutline(ctx, { topic, rawText, settings, signal, route, references, onProgress, language = 'zh', seriesBrief = '', seriesMotif = '', now = '' }) {
  const shape = structureOf(settings?.structure ?? 'entireHistory')
  const minutes = Math.max(LONG_FORM.minMinutes, Math.min(LONG_FORM.maxMinutes, Number(settings?.targetMinutes) || 18))
  const chapterCount = Math.max(shape.minChapters, Math.min(shape.maxChapters, Math.round(minutes * 0.65)))
  if (onProgress) onProgress({ reasoning: 0, text: 0, phase: 'outline' })
  const outlineCall = await callModel(ctx, {
    system: shape.outlineSystem(language),
    user: buildOutlinePrompt({ topic, rawText, minutes, chapterCount, references, language, seriesBrief, seriesMotif, now }),
    maxTokens: 8000,
    signal,
    route,
    reasoningPreference: 'quality',
    onProgress,
  })
  const outline = normalizeStructuredOutline(extractJson(outlineCall.text), { structure: shape.id, minutes, language })
  if (!outline.title) outline.title = String(topic).slice(0, 60)
  // 冷开场是成片前 30 秒唯一的钩子位：模型漏了就必须当场补，
  // 不能只写一条 warning 往下走——正片会直接从第一章平铺直叙开始。
  if (!outline.coldOpen) {
    outline.coldOpen = await repairColdOpen(ctx, outline, { topic, route, signal, language, onProgress })
    if (outline.coldOpen) outline.warnings = outline.warnings.filter(row => !row.startsWith('大纲没有冷开场'))
  }
  return { outline }
}

/**
 * 补写漏掉的冷开场。
 * 只调一次；模型又漏了就返回 null，让调用方保留 warning（不阻断出稿，但用户能看见）。
 */
async function repairColdOpen(ctx, outline, { topic, route, signal, language = 'zh', onProgress = null } = {}) {
  try {
    const call = await callModel(ctx, {
      system: buildColdOpenRepairSystem(language),
      user: buildColdOpenRepairPrompt({ outline, topic }),
      maxTokens: 1200,
      signal,
      route,
      // 和大纲同一档：补冷开场也是「定调」的活，不用最低档
      reasoningPreference: 'quality',
      onProgress,
    })
    return normalizeColdOpen(extractJson(call.text), language)
  } catch {
    return null
  }
}

/** 写冷开场旁白：已有 beats 就直接写；没有就先用模型补 beats。返回大纲快照和正文。 */
export async function writeColdOpenSegment(ctx, outline, {
  topic, signal, route, language = 'zh', onProgress = null,
} = {}) {
  let nextOutline = outline
  let cold = outline?.coldOpen
  if (!cold?.beats?.length) {
    cold = await repairColdOpen(ctx, outline, { topic, route, signal, language, onProgress })
    if (!cold?.beats?.length) throw new Error('冷开场没写出来（模型返回为空），重试一次')
    nextOutline = { ...outline, coldOpen: cold }
  }
  const chapter = {
    title: cold.title || (language === 'en' ? 'Cold Open' : '冷开场'),
    seconds: cold.seconds || 25,
    beats: cold.beats,
  }
  const row = await writeColdOpenNarration(ctx, chapter, {
    topic: outline?.title || topic, language, signal, route, onProgress,
  })
  return { outline: nextOutline, chapter, text: row.text, image: row.image }
}

/** 按已有大纲分批扩写，每章按句打包成段。返回结构和 writeScript 一样。 */
async function writeColdOpenNarration(ctx, chapter, {
  topic, previousTail = '', signal, route, language = 'zh', onProgress = null,
}) {
  const call = await callModel(ctx, {
    system: buildColdOpenSystem(language),
    user: buildChapterBatchPrompt({ chapters: [chapter], topic, previousTail, language }),
    maxTokens: 5000,
    signal,
    route,
    reasoningPreference: 'quality',
    onProgress,
  })
  const rows = normalizeChapterExpand(extractJson(call.text), [chapter])
  if (!rows.length) throw new Error('冷开场没写出来（模型返回为空），重试一次')
  return rows[0]
}

/** 按已有大纲分批扩写，每章按句打包成段。返回结构和 writeScript 一样。 */
export async function expandOutline(ctx, outline, { topic, settings, signal, route, onProgress, language = 'zh', lengthGate = false }) {
  const shape = structureOf(outline?.structure ?? settings?.structure ?? 'entireHistory')
  const chapters = Array.isArray(outline?.chapters) ? outline.chapters : []
  if (!chapters.length) throw new Error('还没有大纲，先生成大纲')
  const segments = []
  let tail = ''
  // 冷开场先写：它是独立的一段钩子，不属于正片章节，但排在所有章节前面
  const cold = outline?.coldOpen
  if (cold?.beats?.length) {
    const coldChapter = {
      title: cold.title || (language === 'en' ? 'Cold Open' : '冷开场'),
      seconds: cold.seconds || 25,
      beats: cold.beats,
    }
    const row = await writeColdOpenNarration(ctx, coldChapter, {
      topic: outline.title || topic, signal, route, language, onProgress,
    })
    const chunks = packChapterSegments(row.text, coldChapter.seconds, language)
    chunks.forEach((text, index) => {
      segments.push({
        id: newId('seg'),
        idx: segments.length,
        text,
        imagePrompt: index === 0 ? row.image : '',
        chapter: coldChapter.title,
        // 冷开场用独立前缀：后续章节 idx 后移时，图片和音频都不会覆盖正片 s001
        imagePrefix: 'cold',
        audioPrefix: 'cold',
        imagePath: null,
        audioPath: null,
        audioSecs: 0,
        error: null,
      })
    })
    tail = row.text.slice(-80)
  }
  for (let i = 0; i < chapters.length; i += LONG_FORM.chaptersPerBatch) {
    const batch = chapters.slice(i, i + LONG_FORM.chaptersPerBatch)
    const call = await callModel(ctx, {
      system: shape.chapterSystem(language, { motif: outline.motif }),
      user: buildChapterBatchPrompt({ chapters: batch, topic: outline.title || topic, previousTail: tail, language }),
      maxTokens: Math.min(24000, 2000 + batch.reduce((sum, row) => sum + chapterChars(row.seconds, language), 0) * 2),
      signal,
      route,
      reasoningPreference: 'quality',
      onProgress,
    })
    let rows = normalizeChapterExpand(extractJson(call.text), batch)
    if (!rows.length) throw new Error('扩写返回的章节对不上号，重试一次')
    // 模型偶尔少写一两章：不能静默跳过，缺章会让后续上下文接错、成片少内容。
    // 对缺的章按原 beats 单独补问一次，仍缺才报错（整条重来比补问贵得多）。
    let missing = batch.map((_, idx) => idx).filter(idx => !rows.some(row => row.idx === idx))
    if (missing.length) {
      const retryChapters = missing.map(idx => batch[idx])
      const retry = await callModel(ctx, {
        system: shape.chapterSystem(language, { motif: outline.motif }),
        user: buildChapterBatchPrompt({ chapters: retryChapters, topic: outline.title || topic, previousTail: tail, language }),
        maxTokens: Math.min(24000, 2000 + retryChapters.reduce((sum, row) => sum + chapterChars(row.seconds, language), 0) * 2),
        signal,
        route,
        reasoningPreference: 'quality',
        onProgress,
      })
      let retryRows = []
      try {
        retryRows = normalizeChapterExpand(extractJson(retry.text), retryChapters)
      } catch {}
      // 补问返回的 idx 是补写批次里的序号，映射回原批次
      for (const row of retryRows) rows.push({ ...row, idx: missing[row.idx] })
      rows.sort((a, b) => a.idx - b.idx)
      missing = missing.filter(idx => !rows.some(row => row.idx === idx))
      if (missing.length) {
        throw new Error(`扩写缺章：${missing.map(idx => batch[idx].title).join('、')}，重试一次`)
      }
    }
    // 模型经常只写半章：90 秒的章只落 200 字。短于预算 70% 时补问一次，
    // 仍然短就按现状往下走（不阻断），至少不会把半章当完整稿直接进配音。
    if (lengthGate) {
      rows = await repairShortChapterRows(ctx, rows, batch, {
        topic: outline.title || topic,
        previousTail: tail,
        language,
        signal,
        route,
        onProgress,
        system: shape.chapterSystem(language, { motif: outline.motif }),
      })
    }
    for (const row of rows) {
      const chapter = batch[row.idx]
      const chunks = packChapterSegments(row.text, chapter.seconds, language)
      chunks.forEach((text, index) => {
        segments.push({
          id: newId('seg'),
          idx: segments.length,
          text,
          // 一句一镜时这个字段不参与；按段出图时才用，多段共用一张代表图
          imagePrompt: index === 0 ? row.image : '',
          chapter: chapter.title,
          imagePath: null,
          audioPath: null,
          audioSecs: 0,
          error: null,
        })
      })
      tail = row.text.slice(-80)
    }
  }
  if (segments.length < 4) throw new Error('长解说只落出几段，重试一次或换个题材')
  return {
    title: outline.title || String(topic).slice(0, 40),
    angle: outline.angle,
    segments,
    outline,
  }
}

/** 兼容旧调用：没有现成大纲就先生成，再扩写。 */
export async function writeLongScript(ctx, opts) {
  const outline = opts.outline ?? (await generateOutline(ctx, opts)).outline
  return expandOutline(ctx, outline, opts)
}

