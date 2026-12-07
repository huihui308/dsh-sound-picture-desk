// 长解说的结构模板：大纲 prompt、章节区间、清洗规则都收在这里。
// script.js 只负责调模型和落盘；换结构不用改写稿主流程。

export const LONG_FORM = {
  minMinutes: 10,
  maxMinutes: 30,
  minChapters: 6,
  maxChapters: 13,
  chaptersPerBatch: 3,
}

const OUTPUT_JSON = '{"title":"...","angle":"一句话立意","motif":"...","coldOpen":{"title":"...","seconds":25,"beats":["...","..."]},"chapters":[{"title":"...","seconds":90,"beats":["...","..."]}]}'

function langHint(language) {
  return language === 'en' ? '\n语言：全英文，给英语观众听；历史名词用通行英文写法。' : ''
}

/**
 * 冷开场与标题公式。冷开场是独立于正片的 20–30 秒钩子，**每种结构都必须给**——
 * 之前写成「可选」，公司编年还专门禁掉，结果大纲里 coldOpen 为 null，
 * 成片直接从第一章平铺直叙开场，前 8 秒没有钩子。
 */
function coldOpenHint(language) {
  return language === 'en'
    ? '\n冷开场（coldOpen，必填）：另给 2–4 个 beats、20–30 秒，第一句就是钩子（反常识结论/具体数字/把「你」丢进现场）；不要把它混进 chapters，也不要写成背景介绍。没有 coldOpen 的 JSON 视为不合格。'
      + '\n标题按平台公式写：The ENTIRE History of <主体> in <分钟数> Minutes（例：The ENTIRE History of Alibaba in 16 Minutes）。'
    : '\n冷开场（coldOpen，必填）：另给 2–4 个 beats、20–30 秒，第一句就是钩子（反常识结论/具体数字/把「你」丢进现场）；不要把它混进 chapters，也不要写成背景介绍。没有 coldOpen 的 JSON 视为不合格。'
      + '\n标题按平台公式写：<主体>的整个历史，<分钟数> 分钟讲完（例：阿里巴巴的整个历史，16 分钟讲完）。'
}

function entireHistoryOutline(language) {
  return `你是长解说的总编剧。先搭骨架，不写正文。

给出一部片子的标题、一句话立意，和 10–13 章。每章要有：
- title：章节名，8–14 字，必须是具体的事件、制度、器物或问题；禁止「背景介绍」「历史影响」这类空章。
- seconds：这一章讲多久，60–110 秒。
- beats：3–5 个必须讲到的具体事实（人名、年份、数字、器物、动作），写成短句。

结构硬要求：
1. 第 1 章在 30 秒内抛出反常识的问题或结论，禁止从「很久以前」开始铺。
2. 中段按时间或因果推进，每章回答一个「为什么」或「怎么做到」，章与章不许重复同一个论点。
3. 最后两章收束：先给一个反直觉的结论，再给一个今天还能看到的痕迹。
4. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${coldOpenHint(language)}${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

function ordealOutline(language) {
  return `你是长解说的总编剧。这一次写「第二人称流程」：听众不是旁观者，而是正在经历这件事的人。

给出一部片子的标题、一句话立意，和 6–10 章。每章要有：
- title：章节名，8–14 字，写成这一步发生了什么（例：「你被带进牢里」「审讯从名字开始」）；不要用年代或「背景」。
- seconds：这一章讲多久，60–120 秒。
- beats：3–5 个必须讲到的具体事实（谁、在哪、做什么、数字、器物），写成短句。

结构硬要求：
1. 第 1 章直接把「你」丢进现场：你已经在那个处境里，不要从「很久以前」开始。
2. 每一章推进流程的下一个阶段：你做了什么 → 对方怎么处置 → 你付出什么代价；章与章按流程或因果推进，不按年代。
3. 全篇第二人称，大纲里要能看出「你」；不要写成第三人称历史综述。
4. 最后两章收束：先给一个反直觉的结论（这套流程真正维护的是什么），再给一个今天还能看到的痕迹。
5. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${coldOpenHint(language)}${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

function dailyLifeOutline(language) {
  return `你是长解说的总编剧。这一次写「日常史」：不讲王朝更替，讲某群人一天怎么过。

给出一部片子的标题、一句话立意，和 6–8 章。每章要有：
- title：章节名，8–14 字，写一个具体切面（例：「第一口饭」「牢房里的马桶」「没有灯的夜」）；不要用年代。
- seconds：这一章讲多久，90–150 秒。
- beats：3–5 个必须讲到的具体事实（食物、器物、工时、价格、规矩、气味）。

结构硬要求：
1. 第 1 章直接把人放进一个具体早晨；不要从「很久以前」开始。
2. 中段按一天的时间或主题推进：起床 → 吃 → 干活 → 娱乐 → 信仰 → 睡觉；每章一个切面，不重复。
3. 最后 1–2 章收束：这些日常说明了什么（阶层、权力、技术、代价）。
4. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${coldOpenHint(language)}${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

function thesisOutline(language) {
  return `你是长解说的总编剧。这一次写「论点驱动」：先给一个反常识论点，再用证据、反驳、转折把它撑住。

给出一部片子的标题、一句话立意，和 7–10 章。每章要有：
- title：章节名，8–14 字，写成这一章要回答的问题或要打的靶子（例：「数字看起来更便宜」「但你没算通勤」）。
- seconds：这一章讲多久，90–150 秒。
- beats：3–5 个必须讲到的具体事实（数字、制度、对照案例）。

结构硬要求：
1. 第 1 章抛出论点 + 一个具体的反常识结论；不要先铺背景。
2. 中段每章推进一层：证据 → 反方最强反驳 → 转折；章与章不许重复同一个论点。
3. 最后 1–2 章收束：这个论点成立的条件，以及它不成立的地方。
4. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${coldOpenHint(language)}${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

function povLadderOutline(language) {
  return `你是长解说的总编剧。这一次写「POV 阶梯」：同一个「你」，从最低等级走到最高等级。

给出一部片子的标题、一句话立意，和 8–12 章 + 一条贯穿意象。每章要有：
- title：等级/阶段名（例：The Student Pilot / The Captain），8–14 字；不要用年份。
- seconds：这一章讲多久，90–150 秒。
- beats：3–5 个必须讲到的具体事实（收入、训练时长、装备、规矩、代价）。

结构硬要求：
1. 第 1 章从最低等级的具体一天开始；不要从「很久以前」开始。
2. 每章升一个等级/阶段：你多会了什么 → 代价是什么 → 你失去/得到什么；章与章不许重复。
3. 最后 1–2 章回望：爬到顶之后，最初那个东西还在不在。
4. motif：给一个贯穿全片的具体物件/地点（例：半空的自动售货机），每个阶段都能出现一次。
5. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${coldOpenHint(language)}${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

const COMPANY_JSON = '{"title":"...","angle":"一句话说明这部片子在讲什么","coldOpen":{"title":"...","seconds":25,"beats":["...","..."]},"chapters":[{"title":"...","seconds":90,"beats":["...","..."]}]}'

function companyHistoryOutline(language) {
  return `你是公司纪录片编剧。这一次写「公司编年」：按时间顺序，把一家公司从成立讲到今天。

给出一部片子的标题、一句话立意（平实说明这部片子讲了什么，不设悬念），和 8–13 章。每章要有：
- title：写成「年份 + 这一阶段发生了什么」，例：「1999：湖畔花园的十八个人」「2003：淘宝出生」；必须按时间先后排序。
- seconds：这一章讲多久，60–110 秒。
- beats：3–5 个必须讲到的具体事实（年份、数字、人名、地点、动作）；其中至少 2 条是有主体的动作（谁在对谁做什么），不要整章只有年份和数字。

结构硬要求：
1. 按时间顺序推进，从公司成立那一年讲起；正片不设悬念、不写反问，但冷开场必须给（见下），它不参与正片时间线。
2. 每章讲清一件事：那一年发生了什么、为什么这样做、后来付了什么代价；不设悬念、不向观众提问、不写「下一章」。
3. 最后一章必须落到今年（当前年份）的最新状态，用当年的财报或数据收尾；材料里没有今年的数字，就写「到目前为止」的确定事实，绝不编。
4. 只陈述事实与后果，不评价监管、不站队。
5. 所有数字和专有名词必须真实；不确定就换成确定的说法。${coldOpenHint(language)}${langHint(language)}

只输出 JSON，不要解释：
${COMPANY_JSON}`
}

const CHAPTER_RULES = [
  '句数以 user prompt 给的字数/词数预算为准；每句 14–24 个汉字（英文 8–13 词），念出来 3–5 秒，用句号收尾。一句一个画面，句子就是后面的分镜单位——句子超过 24 字会被切成两拍、多配一张图，所以尽量一句话只装一件事。',
  '只写这一章 beats 里的具体事实；数字拿不准就写「大约」，不编精确值。',
  '句子之间靠事实推进，禁止「接下来」「让我们看看」「话虽如此」这类过场话。',
  '每章最后一句留扣子，指向下一章要回答的问题。',
  '不写章节标题、不写小标题、不写「画面：」这类提示。',
  '每章另给 image：这一章最有代表性的一个画面，25–60 字，只写看得见的主体、动作、环境、光。',
]

function chapterSystem(language, extraRules = [], { noHook = false } = {}) {
  const rules = [...CHAPTER_RULES, ...extraRules].filter(rule => !(noHook && rule.includes('留扣子')))
  const hint = language === 'en' ? '\n语言：全英文，短句，一句一个意思；不要中文式排比。' : ''
  return `你是长解说撰稿人。给你几章大纲，把每章写成可以直接念的旁白。

规则：
${rules.map((rule, index) => `${index + 1}. ${rule}`).join('\n')}${hint}

只输出 JSON：
{"chapters":[{"idx":0,"text":"这一章的旁白","image":"这一章的画面"}]}`
}

function duplicateTitleWarnings(chapters) {
  const seen = new Set()
  const warnings = []
  for (const row of chapters) {
    if (seen.has(row.title)) warnings.push(`章节名重复：${row.title}`)
    seen.add(row.title)
  }
  return warnings
}

function durationWarnings(chapters, minutes) {
  const total = chapters.reduce((sum, row) => sum + row.seconds, 0)
  const want = Number(minutes) * 60
  if (!want) return []
  return Math.abs(total - want) / want > 0.25
    ? [`总时长 ${Math.round(total / 60)} 分钟，与目标 ${minutes} 分钟差超过 25%`]
    : []
}

export const STRUCTURES = {
  entireHistory: {
    id: 'entireHistory',
    label: '通史压缩',
    note: '一条时间线讲完，开场抛反常问题',
    minChapters: 6,
    maxChapters: 13,
    minSeconds: 45,
    maxSeconds: 120,
    outlineSystem: entireHistoryOutline,
    chapterSystem: language => chapterSystem(language),
    warnings(outline, { minutes = 18 } = {}) {
      return [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
    },
  },
  ordeal: {
    id: 'ordeal',
    label: '第二人称流程',
    note: '跟着「你」走完一场流程，章节是阶段不是年代',
    minChapters: 6,
    maxChapters: 10,
    minSeconds: 60,
    maxSeconds: 120,
    outlineSystem: ordealOutline,
    chapterSystem: language => chapterSystem(language, [
      '全篇第二人称：每章至少 3 句以「你」为主语；不要写成「他/他们」的历史综述。',
      '每一句都是流程的一步：你看到什么、对方做什么、你被带到哪里；少写抽象总结。',
    ]),
    warnings(outline, { minutes = 18 } = {}) {
      const list = [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
      const first = outline.chapters[0]
      if (first && !/你/.test(`${first.title}${(first.beats ?? []).join('')}`)) {
        list.push('第 1 章没有出现「你」，第二人称流程可能写成了第三人称')
      }
      for (const row of outline.chapters) {
        if (/^(第?\s*\d+\s*年|公元)/.test(row.title)) {
          list.push(`「${row.title}」像年代标题，第二人称流程更适合写「这一步发生了什么」`)
        }
      }
      return list
    },
  },
  dailyLife: {
    id: 'dailyLife',
    label: '日常史',
    note: '某群人一天怎么过，章节是切面不是年代',
    minChapters: 6,
    maxChapters: 8,
    minSeconds: 90,
    maxSeconds: 150,
    outlineSystem: dailyLifeOutline,
    chapterSystem: language => chapterSystem(language, [
      '全篇围绕具体器物、动作和时间；少写王朝更替和制度综述。',
      '每章至少 3 个看得见的日常细节（吃什么、用什么、几点起）。',
    ]),
    warnings(outline, { minutes = 18 } = {}) {
      const list = [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
      for (const row of outline.chapters) {
        if (/^(第?\s*\d+\s*年|公元)/.test(row.title)) {
          list.push(`「${row.title}」像年代标题，日常史更适合写「哪个切面」`)
        }
      }
      return list
    },
  },
  thesis: {
    id: 'thesis',
    label: '论点驱动',
    note: '先立论，再给证据、反驳与转折',
    minChapters: 7,
    maxChapters: 10,
    minSeconds: 90,
    maxSeconds: 150,
    outlineSystem: thesisOutline,
    chapterSystem: language => chapterSystem(language, [
      '每章先给一句结论，再用事实撑住；允许下一章反驳上一章。',
      '不要写成时间线；章与章推进的是论证，不是年代。',
    ]),
    warnings(outline, { minutes = 18 } = {}) {
      const list = [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
      const first = outline.chapters[0]
      if (first && !/[？?]|为什么|却|反而|不是/.test(`${first.title}${(first.beats ?? []).join('')}`)) {
        list.push('第 1 章没有看出反常识论点，论点驱动需要一个明确的靶子')
      }
      return list
    },
  },
  companyHistory: {
    id: 'companyHistory',
    label: '公司编年',
    note: '按年代讲完一家公司的来路，正片平铺直叙、冷开场负责钩子',
    minChapters: 6,
    maxChapters: 13,
    minSeconds: 60,
    maxSeconds: 120,
    outlineSystem: companyHistoryOutline,
    chapterSystem: language => chapterSystem(language, [
      '这是公司编年，不是观点片：按年份与因果平铺直叙，不写反问句，不向听众提问。',
      '每章结尾停在事实上，不留「下一章会怎样」的悬念。',
    ], { noHook: true }),
    warnings(outline, { minutes = 18 } = {}) {
      const list = [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
      const first = outline.chapters[0]
      if (first && !/(19|20)\d{2}/.test(`${first.title}${(first.beats ?? []).join('')}`)) {
        list.push('第 1 章没有出现年份，公司编年要从成立那一年讲起')
      }
      return list
    },
  },
  povLadder: {
    id: 'povLadder',
    label: 'POV 阶梯',
    note: '同一个「你」的等级/阶段阶梯，一条贯穿意象',
    minChapters: 8,
    maxChapters: 12,
    minSeconds: 90,
    maxSeconds: 150,
    outlineSystem: povLadderOutline,
    chapterSystem: (language, { motif = '' } = {}) => chapterSystem(language, [
      '全篇第二人称：每章同一个主角升一个等级/阶段；不要换人。',
      motif
        ? `贯穿意象：「${motif}」——每一章至少出现一次，但不要解释它。`
        : '如果大纲给了贯穿意象，每一章至少出现一次。',
    ]),
    warnings(outline, { minutes = 18 } = {}) {
      const list = [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
      if (!String(outline.motif ?? '').trim()) list.push('POV 阶梯建议给一条贯穿意象（一个反复出现的物件/地点）')
      const first = outline.chapters[0]
      if (first && !/你/.test(`${first.title}${(first.beats ?? []).join('')}`)) {
        list.push('第 1 章没有出现「你」，POV 阶梯应该从「你」的最低等级开始')
      }
      return list
    },
  },
}

export function structureOf(id) {
  return STRUCTURES[id] ?? STRUCTURES.entireHistory
}

export function structureList() {
  return Object.values(STRUCTURES).map(row => ({
    id: row.id,
    label: row.label,
    note: row.note,
    minChapters: row.minChapters,
    maxChapters: row.maxChapters,
    minSeconds: row.minSeconds,
    maxSeconds: row.maxSeconds,
  }))
}

/** 冷开场清洗：模型偶尔给 null 或只有标题，这里统一成 2–4 条 beats、20–30 秒。 */
export function normalizeColdOpen(parsed, language = 'zh') {
  const raw = parsed?.coldOpen && typeof parsed.coldOpen === 'object' ? parsed.coldOpen : null
  const beats = (Array.isArray(raw?.beats) ? raw.beats : [])
    .map(beat => String(beat ?? '').trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 4)
  if (!beats.length) return null
  return {
    title: String(raw.title ?? '').trim().slice(0, 60) || (language === 'en' ? 'Cold Open' : '冷开场'),
    seconds: Math.max(20, Math.min(30, Math.round(Number(raw.seconds) || 25))),
    beats,
  }
}

/** 标题是否用了平台公式（英文 The ENTIRE History of X in N Minutes / 中文 …的整个历史，N 分钟讲完）。 */
export function titleFollowsFormula(title, language = 'zh') {
  const text = String(title ?? '')
  return language === 'en'
    ? /\bin\s*\d+\s*Minutes\b/i.test(text) || /entire history/i.test(text)
    : /分钟/.test(text) || /整个历史/.test(text)
}

/** 大纲漏了冷开场时的补写 prompt：只让它写钩子，不重写章节。 */
export function buildColdOpenRepairSystem(language = 'zh') {
  const hint = language === 'en'
    ? '\nLanguage: English. 40–70 words, short punchy sentences.'
    : ''
  return `你是长解说撰稿人。这份大纲漏了冷开场，现在只补它，不动章节。${hint}

规则：
1. 2–4 条 beats，中文 80–120 字（英文 40–70 词），念出来约 20–30 秒。
2. 第一句就是钩子：反常识结论、具体数字，或直接把「你」丢进现场；不要「很久以前」「今天讲讲」。
3. 只能用大纲里已有的事实与数字；不编新数字。
4. 最后一句留扣子，把听众带进第 1 章。
5. 只输出 JSON：{"coldOpen":{"title":"...","seconds":25,"beats":["...","..."]}}`
}

export function buildColdOpenRepairPrompt({ outline, topic }) {
  return JSON.stringify({
    topic: topic ?? '',
    title: outline?.title ?? '',
    angle: outline?.angle ?? '',
    firstChapter: (outline?.chapters ?? [])[0] ?? null,
    alreadyWritten: (outline?.chapters ?? []).slice(0, 2).map(row => row.title),
  })
}


export function normalizeStructuredOutline(parsed, { structure = 'entireHistory', minutes = 18, language = 'zh' } = {}) {
  const shape = structureOf(structure)
  const raw = Array.isArray(parsed?.chapters) ? parsed.chapters : []
  const chapters = raw
    .map(row => ({
      title: String(row?.title ?? '').trim().slice(0, 60),
      seconds: Math.max(shape.minSeconds, Math.min(shape.maxSeconds, Math.round(Number(row?.seconds) || 90))),
      beats: (Array.isArray(row?.beats) ? row.beats : [])
        .map(beat => String(beat ?? '').trim().slice(0, 160))
        .filter(Boolean)
        .slice(0, 5),
    }))
    .filter(row => row.title && row.beats.length)
    .slice(0, shape.maxChapters)
  if (chapters.length < shape.minChapters) {
    throw new Error(`大纲只给了 ${chapters.length} 章，至少要 ${shape.minChapters} 章才撑得起长解说，重试一次`)
  }
  // 冷开场独立于正片：2–4 个 beats，20–30 秒
  const coldOpen = normalizeColdOpen(parsed, language)
  const want = Math.max(LONG_FORM.minMinutes, Math.min(LONG_FORM.maxMinutes, Number(minutes) || 18)) * 60
  // 正片只分配「目标 - 冷开场」，整片总长仍接近目标
  const chapterWant = Math.max(60, want - (coldOpen?.seconds ?? 0))
  const sum = chapters.reduce((total, row) => total + row.seconds, 0)
  const scale = sum > 0 ? chapterWant / sum : 1
  for (const row of chapters) {
    row.seconds = Math.max(shape.minSeconds, Math.min(shape.maxSeconds, Math.round(row.seconds * scale)))
  }
  const motif = String(parsed?.motif ?? '').trim().slice(0, 160)
  const title = String(parsed?.title ?? '').trim().slice(0, 60)
  const warnings = shape.warnings({ chapters, motif }, { minutes, language })
  if (!coldOpen) warnings.unshift('大纲没有冷开场（coldOpen）：前 30 秒会平铺直叙，应该在扩写前补一条钩子')
  if (title && !titleFollowsFormula(title, language)) {
    warnings.push(language === 'en'
      ? `标题不是平台公式：建议写成「The ENTIRE History of … in N Minutes」（现在是「${title}」）`
      : `标题不是平台公式：建议写成「… 的整个历史，N 分钟讲完」（现在是「${title}」）`)
  }
  return {
    title,
    angle: String(parsed?.angle ?? '').trim().slice(0, 200),
    motif,
    coldOpen,
    structure: shape.id,
    chapters,
    warnings,
    generatedAt: new Date().toISOString(),
  }
}
