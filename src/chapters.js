// 章节推断：老项目的 segments 可能没写 chapter，派生和章节时间轴不能因此全并到第 1 章。
//
// 顺序优先级：
// 1. 段上已经写了章节名，且能对上大纲 → 直接用；
// 2. 段文本和某一章的 title/beats 有足够重叠 → 用重叠最多的那章；
// 3. 都对不上 → 按段在全文里的位置比例落到对应章，保证不会全部回到第 1 章。

const CJK_RE = /[一-鿿]/
const WORD_RE = /[a-z0-9]+/g
const CJK_CHAR_RE = /[一-鿿]/g

function tokenList(text) {
  const value = String(text ?? '').toLowerCase()
  const words = value.match(WORD_RE) ?? []
  const cjk = value.match(CJK_CHAR_RE) ?? []
  const bigrams = []
  for (let i = 0; i < cjk.length - 1; i += 1) bigrams.push(cjk[i] + cjk[i + 1])
  return [...words, ...bigrams]
}

function tokenCounts(tokens) {
  const counts = new Map()
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1)
  return counts
}

function overlapScore(textTokens, chapterTokens) {
  const textCounts = tokenCounts(textTokens)
  const chapterCounts = tokenCounts(chapterTokens)
  let score = 0
  for (const [token, count] of chapterCounts) {
    score += Math.min(count, textCounts.get(token) ?? 0)
  }
  return score
}

function chapterText(chapter) {
  const beats = Array.isArray(chapter?.beats) ? chapter.beats : []
  return [chapter?.title, ...beats].map(value => String(value ?? '')).join(' ')
}

function containsCJK(text) {
  return CJK_RE.test(String(text ?? ''))
}

function fallbackIndex(outline, segmentIndex, segmentCount) {
  const chapters = outline?.chapters ?? []
  if (!chapters.length) return 0
  const seconds = chapters.map(row => Math.max(1, Number(row?.seconds) || 90))
  const total = seconds.reduce((sum, value) => sum + value, 0)
  const count = Math.max(1, Number(segmentCount) || 1)
  const index = Math.max(0, Math.min(count - 1, Number(segmentIndex) || 0))
  const target = ((index + 0.5) / count) * total
  let cursor = 0
  for (let i = 0; i < seconds.length; i += 1) {
    cursor += seconds[i]
    if (target < cursor) return i
  }
  return seconds.length - 1
}

/**
 * 推断一段属于哪一章。
 * @returns {number} -1 = 冷开场；否则是 outline.chapters 的下标。
 */
export function inferChapterIndex(segment, outline, {
  segmentIndex = 0,
  segmentCount = 1,
  useTitle = true,
} = {}) {
  const chapters = Array.isArray(outline?.chapters) ? outline.chapters : []
  if (!chapters.length) return 0

  const rawTitle = String(segment?.chapter ?? '').trim()
  const title = useTitle ? rawTitle : ''
  const coldTitle = String(outline?.coldOpen?.title ?? '').trim()
  // 冷开场是显式标出来的独立段，修数据时也要保留
  if (rawTitle && coldTitle && rawTitle === coldTitle) return -1
  if (title) {
    const exact = chapters.findIndex(row => String(row?.title ?? '').trim() === title)
    if (exact >= 0) return exact
  }

  const text = String(segment?.text ?? '').trim()
  if (text) {
    const textTokens = tokenList(text)
    let best = -1
    let bestScore = 0
    for (let i = 0; i < chapters.length; i += 1) {
      const score = overlapScore(textTokens, tokenList(chapterText(chapters[i])))
      if (score > bestScore) {
        best = i
        bestScore = score
      }
    }
    // 中文用二元组，一条巧合的常用词不够；英文一个独特单词就够了。
    const threshold = containsCJK(text) ? 2 : 1
    if (best >= 0 && bestScore >= threshold) return best
    // 冷开场没有标题时，文本明显更像冷开场的 beats，也可以认出来。
    if (outline?.coldOpen && !coldTitle) {
      const coldScore = overlapScore(textTokens, tokenList(chapterText(outline.coldOpen)))
      if (coldScore > bestScore && coldScore >= threshold) return -1
    }
  }

  return fallbackIndex(outline, segmentIndex, segmentCount)
}

/**
 * 修一段项目数据的章节标：老项目/派生项目里 chapter 丢了或标错了，按文本重新对齐。
 * 返回新的 segments 数组（不原地改传进来的对象）。
 */
export function repairSegmentChapters(item) {
  const outline = item?.outline
  const segments = Array.isArray(item?.segments) ? item.segments : []
  if (!outline?.chapters?.length || !segments.length) return { segments, changed: 0 }
  // 修数据时必须忽略现有 chapter：它可能就是错的，按文本重新判。
  const indexes = inferChapterIndexes(segments, outline, { useTitle: false })
  let changed = 0
  const next = segments.map((segment, index) => {
    const idx = indexes[index]
    const title = idx === -1
      ? String(outline?.coldOpen?.title ?? '').trim()
      : String(outline?.chapters?.[idx]?.title ?? '').trim()
    if (!title || String(segment?.chapter ?? '').trim() === title) return segment
    changed += 1
    return { ...segment, chapter: title }
  })
  return { segments: next, changed }
}

/** 给一组段推断章节；正片章节号保持单调，冷开场 -1 不影响后续章节。 */
export function inferChapterIndexes(segments, outline, { startIndex = 0, useTitle = true } = {}) {
  const list = Array.isArray(segments) ? segments : []
  let last = Math.max(0, Number(startIndex) || 0)
  return list.map((segment, index) => {
    const inferred = inferChapterIndex(segment, outline, {
      segmentIndex: index,
      segmentCount: list.length,
      useTitle,
    })
    if (inferred < 0) return inferred
    last = Math.max(last, inferred)
    return last
  })
}
