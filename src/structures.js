// 长解说的结构模板：大纲 prompt、章节区间、清洗规则都收在这里。
// script.js 只负责调模型和落盘；换结构不用改写稿主流程。

export const LONG_FORM = {
  minMinutes: 10,
  maxMinutes: 30,
  minChapters: 6,
  maxChapters: 13,
  chaptersPerBatch: 3,
}

const OUTPUT_JSON = '{"title":"...","angle":"一句话立意","chapters":[{"title":"...","seconds":90,"beats":["...","..."]}]}'

function langHint(language) {
  return language === 'en' ? '\n语言：全英文，给英语观众听；历史名词用通行英文写法。' : ''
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
4. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${langHint(language)}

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
5. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

const CHAPTER_RULES = [
  '每章 6–10 句，每句 18–30 个汉字（英文 10–16 词），用句号收尾。一句一个画面，句子就是后面的分镜单位。',
  '只写这一章 beats 里的具体事实；数字拿不准就写「大约」，不编精确值。',
  '句子之间靠事实推进，禁止「接下来」「让我们看看」「话虽如此」这类过场话。',
  '每章最后一句留扣子，指向下一章要回答的问题。',
  '不写章节标题、不写小标题、不写「画面：」这类提示。',
  '每章另给 image：这一章最有代表性的一个画面，25–60 字，只写看得见的主体、动作、环境、光。',
]

function chapterSystem(language, extraRules = []) {
  const rules = [...CHAPTER_RULES, ...extraRules]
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

export function normalizeStructuredOutline(parsed, { structure = 'entireHistory', minutes = 18, language = 'zh' } = {}) {
  const shape = structureOf(structure)
  const raw = Array.isArray(parsed?.chapters) ? parsed.chapters : []
  const chapters = raw
    .map(row => ({
      title: String(row?.title ?? '').trim().slice(0, 40),
      seconds: Math.max(shape.minSeconds, Math.min(shape.maxSeconds, Math.round(Number(row?.seconds) || 90))),
      beats: (Array.isArray(row?.beats) ? row.beats : [])
        .map(beat => String(beat ?? '').trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 5),
    }))
    .filter(row => row.title && row.beats.length)
    .slice(0, shape.maxChapters)
  if (chapters.length < shape.minChapters) {
    throw new Error(`大纲只给了 ${chapters.length} 章，至少要 ${shape.minChapters} 章才撑得起长解说，重试一次`)
  }
  const want = Math.max(LONG_FORM.minMinutes, Math.min(LONG_FORM.maxMinutes, Number(minutes) || 18)) * 60
  const sum = chapters.reduce((total, row) => total + row.seconds, 0)
  const scale = sum > 0 ? want / sum : 1
  for (const row of chapters) {
    row.seconds = Math.max(shape.minSeconds, Math.min(shape.maxSeconds, Math.round(row.seconds * scale)))
  }
  return {
    title: String(parsed?.title ?? '').trim().slice(0, 60),
    angle: String(parsed?.angle ?? '').trim().slice(0, 200),
    structure: shape.id,
    chapters,
    warnings: shape.warnings({ chapters }, { minutes, language }),
    generatedAt: new Date().toISOString(),
  }
}
