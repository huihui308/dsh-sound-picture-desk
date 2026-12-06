// 双语派生：翻译大纲、按共用分镜写目标语言旁白。
// 只做 prompt 与清洗，不读盘、不联网；host 负责建项目、复制图片、落盘。
import { newId } from './store.js'

const TARGET_LABEL = { zh: '中文', en: 'English' }

export function buildTranslateSystem(language) {
  const target = TARGET_LABEL[language] ?? TARGET_LABEL.zh
  // 直译会把「马云 / 蔡崇信 / 50 万元」原样搬到英文里：英语观众看到 Ma Yun、
  // 还要自己算汇率，听起来像译文而不是本地节目。这里是「本地化改写」，不是逐字翻译。
  const localize = language === 'en'
    ? `
本地化硬要求（不是逐字翻译）：
1. 人名用英语世界通行的写法：马云 → Jack Ma、蔡崇信 → Joseph Tsai、张勇 → Daniel Zhang、孙正义 → Masayoshi Son、杨致远 → Jerry Yang；没有通行写法的中国人名用拼音（Zhang San），第一次出现时补一句身份（Alibaba's first CEO）。
2. 金额换成英语观众能直接理解的口径：保留人民币原值并给美元换算，例「RMB 5.4 billion (about USD 760 million)」；年份、倍数、员工数按原值写，不要换单位。
3. 机构、产品、法规用官方英文名：淘宝 → Taobao、天猫 → Tmall、支付宝 → Alipay、双 11 → Double 11 / Singles' Day、中国供应商 → Gold Supplier。
4. 不要保留中文语序和四字短语的直译；一句话讲一件事，beats 写成能被念出来的短句。
5. 章节名保持「具体事件/阶段」，不要翻译成空泛的「Background」。`
    : ''
  return `你是长解说的本地化编辑。把用户给的这份大纲本地化成${target}。
硬要求：
1. 保持章节数量、顺序、每章秒数、每条 beat 的数量完全不变；事实不增删，措辞按目标语言的表达重写。
2. 章节名保持「具体事件/阶段」，不要翻译成空泛的「背景介绍」。
3. 如果源大纲有 coldOpen，也要本地化它；秒数与 beat 数量保持不变。没有就不要凭空加。${localize}
4. 只输出 JSON，不要解释：
{"title":"...","angle":"...","coldOpen":{"title":"...","seconds":25,"beats":["...","..."]},"chapters":[{"title":"...","seconds":90,"beats":["...","..."]}]}`
}

export function buildTranslatePrompt({ outline }) {
  const cold = outline?.coldOpen
  return JSON.stringify({
    title: outline?.title ?? '',
    angle: outline?.angle ?? '',
    ...(cold
      ? { coldOpen: { title: cold.title ?? '', seconds: cold.seconds ?? 25, beats: cold.beats ?? [] } }
      : {}),
    chapters: (outline?.chapters ?? []).map(row => ({
      title: row.title,
      seconds: row.seconds,
      beats: row.beats ?? [],
    })),
  })
}

/** 翻译清洗：按索引对齐；章节数、秒数、beats 数以源大纲为准，缺的回落源文。 */
export function normalizeTranslatedOutline(parsed, source, language = 'zh') {
  const srcChapters = Array.isArray(source?.chapters) ? source.chapters : []
  const got = Array.isArray(parsed?.chapters) ? parsed.chapters : []
  const chapters = srcChapters.map((src, index) => {
    const row = got[index] ?? {}
    const beats = (Array.isArray(row.beats) ? row.beats : [])
      .map(beat => String(beat ?? '').trim().slice(0, 80))
      .filter(Boolean)
    return {
      title: String(row.title ?? '').trim().slice(0, 40) || src.title,
      seconds: src.seconds,
      beats: beats.length === (src.beats ?? []).length ? beats : src.beats,
    }
  })
  const srcCold = source?.coldOpen && typeof source.coldOpen === 'object' ? source.coldOpen : null
  let coldOpen = null
  if (srcCold) {
    const got = parsed?.coldOpen && typeof parsed.coldOpen === 'object' ? parsed.coldOpen : {}
    const beats = (Array.isArray(got.beats) ? got.beats : [])
      .map(beat => String(beat ?? '').trim().slice(0, 80))
      .filter(Boolean)
    coldOpen = {
      title: String(got.title ?? '').trim().slice(0, 40) || srcCold.title,
      seconds: srcCold.seconds,
      beats: beats.length === (srcCold.beats ?? []).length ? beats : srcCold.beats,
    }
  }
  return {
    title: String(parsed?.title ?? '').trim().slice(0, 60) || source?.title || '',
    angle: String(parsed?.angle ?? '').trim().slice(0, 200) || source?.angle || '',
    ...(coldOpen ? { coldOpen } : { coldOpen: null }),
    structure: source?.structure ?? 'entireHistory',
    chapters,
    warnings: source?.warnings ?? [],
    generatedAt: new Date().toISOString(),
    language,
  }
}

export function buildShotWriteSystem(language) {
  const target = TARGET_LABEL[language] ?? TARGET_LABEL.zh
  return `你是长解说的${target}撰稿人。给你一章已经画好的共用分镜，请给每一镜写一句旁白。

硬要求：
1. 每一镜恰好一句，数量与镜头数完全一致；不许合并、拆分或跳过镜头。
2. 不是翻译源语言稿：按${target}的节奏重写，只写这一镜能画出来的内容。
3. 事实只取自这一章的 beats；不新增事实、不编数字。
4. 中文每句 14–24 个汉字；英文每句 8–13 个词；念出来 3–5 秒（英文按 150–160 wpm 的节奏写，别写成一口气念不完的长句）。
5. 句子之间靠事实推进，不写「接下来」「让我们看看」这类过场话。
6. 只输出 JSON，不要解释：
{"lines":[{"shotIdx":0,"text":"这一镜的旁白"}]}
shotIdx 是这一批里的序号，从 0 开始。`
}

export function buildShotWritePrompt({ chapter, shots, previousTail, language }) {
  const lines = [`本章：${chapter?.title ?? ''}`]
  if (chapter?.beats?.length) {
    lines.push('必须讲到的事实：')
    for (const beat of chapter.beats) lines.push(`- ${beat}`)
  }
  if (previousTail) lines.push('', `上一章结尾（接住它）：${previousTail}`)
  lines.push('', '共用分镜（按顺序，图已经画好）：')
  ;(shots ?? []).forEach((shot, index) => {
    lines.push(`[${index}] ${shot.desc || '（无描述）'}（目标约 ${shot.targetSeconds ?? 5} 秒）`)
  })
  return lines.join('\n')
}

export function normalizeShotLines(parsed, shots) {
  const rows = Array.isArray(parsed?.lines) ? parsed.lines : []
  const byIdx = new Map()
  for (const row of rows) {
    const idx = Number(row?.shotIdx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= shots.length) continue
    const text = String(row?.text ?? '').trim().slice(0, 240)
    if (text) byIdx.set(idx, text)
  }
  const missing = shots.map((_, idx) => idx).filter(idx => !byIdx.has(idx))
  if (missing.length) {
    throw new Error(`有 ${missing.length} 镜没写出来（第 ${missing.slice(0, 5).join('、')} 镜），重试一次`)
  }
  return shots.map((_, idx) => byIdx.get(idx))
}

/** 每 4 镜打成一个 TTS 段：段是配音单位，镜是画面/字幕单位。不跨章。 */
export function groupShotsIntoSegments({ shots, chapter, language = 'zh', size = 4 }) {
  const joiner = language === 'en' ? ' ' : ''
  const segments = []
  for (let i = 0; i < shots.length; i += size) {
    const group = shots.slice(i, i + size)
    const first = group[0]
    const text = group.map(shot => String(shot.text ?? '').trim()).filter(Boolean).join(joiner)
    segments.push({
      id: newId('seg'),
      text,
      chapter: chapter ?? '',
      imagePrompt: '',
      imagePath: first?.imagePath ?? null,
      imageAt: first?.imageAt ?? null,
      imageSize: first?.imageSize ?? null,
      audioPath: null,
      audioSecs: 0,
      error: null,
      shots: group.map((shot, idx) => ({
        id: newId('shot'),
        idx,
        text: String(shot.text ?? '').trim(),
        prompt: String(shot.desc ?? '').trim(),
        imagePath: shot.imagePath ?? null,
        imageAt: shot.imageAt ?? null,
        imageSize: shot.imageSize ?? null,
        error: null,
      })),
    })
  }
  return segments
}
