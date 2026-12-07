// 一句一镜的时间轴：旁白仍按"段"合成，所以句子的起止只能从段音频里推断。
//
// 做法：句长权重给一个初值，再让切点落到最近的静音里。
// 不追求逐字对齐——画面换在停顿处，观众看到的就是"这句话说完了"。
import { segmentSpan } from './render.js'
import { inferChapterIndexes } from './chapters.js'

const MIN_SHOT = 0.35

/** 语音权重：只数真正念出来的字，标点不算。 */
export function speechWeight(text) {
  const chars = String(text ?? '').match(/[\u4e00-\u9fff0-9A-Za-z]/g)
  if (!chars) return 1
  // 英文按词算会短，按字符算又长；折中：字母 0.6，汉字/数字 1
  let weight = 0
  for (const ch of chars) weight += /[A-Za-z]/.test(ch) ? 0.6 : 1
  return Math.max(1, weight)
}

/** 按字数比例分，兜底用：没有静音信息或句子太多时。 */
export function distributeByChars(sentences, audioSecs) {
  const total = Math.max(0.5, Number(audioSecs) || 0)
  const weights = sentences.map(speechWeight)
  const sum = weights.reduce((a, b) => a + b, 0) || 1
  const cuts = [0]
  let acc = 0
  for (let i = 0; i < sentences.length - 1; i += 1) {
    acc += weights[i]
    cuts.push(Math.round((total * acc / sum) * 1000) / 1000)
  }
  cuts.push(total)
  return cuts
}

/**
 * 句界推断。
 * @param {object} input
 * @param {string[]} input.sentences 句子（顺序即旁白顺序）
 * @param {number} input.audioSecs 这一段音频时长
 * @param {{start:number,end:number}[]} [input.pauses] 静音区间（秒）
 * @returns {number[]} 长度 = sentences.length + 1，首 0 尾 audioSecs
 */
export function planCuts({ sentences, audioSecs, pauses = [] }) {
  const list = (sentences ?? []).map(row => String(row ?? '').trim()).filter(Boolean)
  if (list.length <= 1) return [0, Math.max(0.5, Number(audioSecs) || 0)]
  const total = Math.max(0.5, Number(audioSecs) || 0)
  const fallback = distributeByChars(list, total)
  if (total < list.length * MIN_SHOT) return fallback

  // 去掉首尾静音，切点只在"说话中间"的停顿里找
  const inner = (Array.isArray(pauses) ? pauses : [])
    .map(row => ({ start: Math.max(0, Number(row?.start) || 0), end: Math.min(total, Number(row?.end) || 0) }))
    .filter(row => row.end - row.start >= 0.1 && row.start > 0.05 && row.end < total - 0.05)
  if (inner.length < list.length - 1) return fallback

  const lead = (() => {
    const head = (Array.isArray(pauses) ? pauses : []).find(row => (Number(row?.start) || 0) < 0.08)
    return head ? Math.min(0.4, Number(head.end) || 0) : 0.1
  })()
  const tail = (() => {
    const last = [...(Array.isArray(pauses) ? pauses : [])].reverse().find(row => (Number(row?.end) || 0) > total - 0.08)
    return last ? Math.min(0.4, total - (Number(last.start) || 0)) : 0.1
  })()
  const span = Math.max(0.3, total - lead - tail)
  const weights = list.map(speechWeight)
  const sum = weights.reduce((a, b) => a + b, 0) || 1
  const estimates = []
  let acc = 0
  for (let i = 0; i < list.length - 1; i += 1) {
    acc += weights[i]
    estimates.push(lead + span * acc / sum)
  }

  const K = list.length - 1
  const cands = inner.map(row => ({ at: (row.start + row.end) / 2, len: row.end - row.start }))
  const M = cands.length
  const INF = 1e12
  const dp = Array.from({ length: K + 1 }, () => new Float64Array(M + 1).fill(INF))
  const back = Array.from({ length: K + 1 }, () => new Int32Array(M + 1).fill(-1))
  for (let j = 0; j <= M; j += 1) dp[0][j] = 0
  const penalty = len => (len < 0.18 ? 1.3 : len < 0.28 ? 0.55 : len < 0.4 ? 0.18 : 0)
  for (let i = 1; i <= K; i += 1) {
    for (let j = 1; j <= M; j += 1) {
      const cand = cands[j - 1]
      for (let k = 0; k < j; k += 1) {
        if (dp[i - 1][k] >= INF) continue
        if (i >= 2 && cand.at - cands[k - 1].at < MIN_SHOT) continue
        const cost = dp[i - 1][k] + Math.abs(cand.at - estimates[i - 1]) / 0.38 + penalty(cand.len)
        if (cost < dp[i][j]) { dp[i][j] = cost; back[i][j] = k }
      }
    }
  }
  let best = 0
  for (let j = 1; j <= M; j += 1) if (dp[K][j] < dp[K][best]) best = j
  if (dp[K][best] >= INF) return fallback
  const chosen = []
  let j = best
  for (let i = K; i >= 1; i -= 1) {
    chosen.push(cands[j - 1].at)
    j = back[i][j]
    if (j < 0) return fallback
  }
  chosen.reverse()
  const cuts = [0]
  let prev = 0
  for (const at of chosen) {
    const value = Math.max(prev + MIN_SHOT, Math.min(at, total - MIN_SHOT * (K - cuts.length + 1)))
    cuts.push(Math.round(value * 1000) / 1000)
    prev = value
  }
  cuts.push(Math.round(total * 1000) / 1000)
  // 兜底校验：必须严格递增
  for (let i = 1; i < cuts.length; i += 1) if (cuts[i] <= cuts[i - 1]) return fallback
  return cuts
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
 * 成片章节时间轴：必须和 layoutCues 用同一套 segmentSpan / overlap / offset。
 * 第一章从 0 开始；有片头/封面时补一条 Intro 0:00，满足 YouTube 的首条章节要求。
 */
export function chapterTimeline(segments, outline, { overlap = 0, offset = 0 } = {}) {
  const rows = []
  let cursor = offset
  let last = null
  // 老项目/派生项目的段可能没写 chapter：按文本推断，否则章节会从第二段开始被吞掉。
  const list = segments ?? []
  const inferred = inferChapterIndexes(list, outline)
  list.forEach((seg, index) => {
    const chapterIdx = inferred[index] ?? 0
    const fallbackTitle = chapterIdx === -1
      ? String(outline?.coldOpen?.title ?? '')
      : String(outline?.chapters?.[chapterIdx]?.title ?? '')
    const title = String(seg.chapter ?? '').trim() || fallbackTitle.trim()
    if (title && title !== last) {
      rows.push({ title, start: Math.max(0, cursor) })
      last = title
    }
    cursor += segmentSpan(seg.audioSecs) - overlap
  })
  // YouTube 要求首条章节从 0:00 开始；但不要为了满足它插一条空洞的「Intro」。
  // 片头/封面占掉前几秒时，把第一个真实章节的起点拉回 0，章节名仍然是内容标题。
  if (rows.length && rows[0].start > 0.5) rows[0].start = 0
  return rows
}
