// 一句一镜：把一段旁白按句末标点切成句子。
//
// 为什么不用模型切：模型会"合并同类句""为画面服务地改写"，切出来的句子和旁白对不上，
// 时间轴就没法按句对齐。这里只做确定性的标点切分，模型只负责给每句写画面。

/** 句末标点后面允许跟的收尾符号（引号、括号），它们跟着前一句走。 */
const CLOSERS = '”’」』】）)'

/** 头衔缩写：无论后面是不是大写，句点都不是句末（Mr. Smith / Dr. Jones）。 */
const TITLES = new Set(['mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st'])

/** 其他常见缩写：后面接小写正文时不断句；接大写时更可能是句末（Acme Inc. The next）。 */
const ABBREVIATIONS = new Set([
  'vs', 'etc', 'eg', 'ie', 'us', 'uk', 'am', 'pm', 'no', 'fig', 'dept', 'est', 'approx', 'inc', 'ltd', 'co',
])

/**
 * 按句末标点切句。
 * - 中文：。！？…
 * - 英文：. ! ?（后面必须跟空白或结束，避免把 3.5 / Mr. 切开）
 * - 没有标点的碎片并回上一句；整段没有句末标点时，按逗号/分号切一次兜底。
 */
export function splitSentences(text) {
  const source = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (!source) return []
  const picked = []
  let buffer = ''
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    buffer += ch
    if (!'。！？….!?'.includes(ch)) continue
    // 英文句号：后面必须不是数字/字母，否则是小数或缩写
    if (ch === '.' || ch === '!' || ch === '?') {
      const next = source[i + 1] ?? ''
      if (ch === '.' && /[0-9A-Za-z]/.test(next)) continue
      // 句号要求后面是空白/收尾；感叹号问号不要求（英文里 !Then 也能断）
      if (ch === '.' && next && !/[\s"'”’)\]]/.test(next)) continue
      // U.S. / Mr. / e.g. 这类缩写：句点+空白后面若还是正文，不当作句末；
      // 整段结尾的缩写（... at Acme Inc.）仍正常收句。
      if (ch === '.' && next) {
        const token = (buffer.match(/(?:[A-Za-z]\.)*[A-Za-z]+\.$/) ?? [''])[0]
        const bare = token.toLowerCase().replace(/\./g, '')
        // 单个大写首字母（J. Smith）永远是缩写，不是句末
        if (token && /^[A-Z]\.$/.test(token)) continue
        if (token && TITLES.has(bare)) continue
        if (token && (bare === 'eg' || bare === 'ie')) continue
        if (token && ABBREVIATIONS.has(bare)) {
          const nextWord = (source.slice(i + 1).match(/\s+(\S+)/) ?? [])[1] ?? ''
          // U.S. economy / Inc. filed：后面是小写正文，不断句
          if (!/^[A-Z]/.test(nextWord)) continue
        }
      }
    }
    // 把紧跟的收尾符号（引号等）并进来
    let j = i + 1
    let closers = ''
    while (j < source.length && CLOSERS.includes(source[j])) { closers += source[j]; j += 1 }
    // 连续的句末标点（？！、……）合成一句
    let k = j
    while (k < source.length && '。！？….!?'.includes(source[k])) { buffer += source[k]; k += 1 }
    const sentence = (buffer + closers).trim()
    if (sentence) picked.push(sentence)
    buffer = ''
    i = k - 1
  }
  const tail = buffer.trim()
  if (tail) {
    if (picked.length) {
      // 英文末句缺句末标点时直接拼接会吞掉句间空格（"He left.Then he came back"）。
      // 只有前一句以 ASCII 正文/收尾符结尾、且 tail 以 ASCII 字母数字开头才补空格；
      // 中文本来就不该有空格，保持原样。
      const prev = picked[picked.length - 1]
      const needSpace = /[0-9A-Za-z.!?"'”’)\]]$/.test(prev) && /^[0-9A-Za-z]/.test(tail)
      picked[picked.length - 1] = needSpace ? `${prev} ${tail}` : prev + tail
    } else {
      picked.push(tail)
    }
  }
  // 整段只有一句、且压根没有句末标点：按逗号/分号切成小段，避免"一句"变成 100 多字。
  // 注意两点：① 有一句落单但带句号时不要在这里切（否则会把正常的一句话拆碎）；
  // ② 千分位逗号（500,000）不是句内停顿，交给 splitClauses 里的数字判断。
  if (picked.length === 1) {
    const body = picked[0] ?? source
    const hasSentenceEnd = /[。！？.!?…]/.test(body.replace(/\d\.\d/g, ''))
    if (!hasSentenceEnd && body.length > 48) {
      const parts = splitClauses(body)
      if (parts.length > 1) {
        const en = /^[\x20-\x7E]+$/.test(body)
        const glue = en ? ' ' : ''
        // 太短的碎片并到前一块，别切出"他。"这种一两个字的镜头
        const merged = []
        for (const part of parts) {
          if (merged.length && (merged[merged.length - 1].length < 8 || part.length < 8)) {
            merged[merged.length - 1] += glue + part
          } else {
            merged.push(part)
          }
        }
        return merged
      }
    }
  }
  return picked
}

/** 分句内部的停顿标点：一句太长时在这里断成「一拍」。 */
const CLAUSE_MARKS = '，、；：,;:'

/**
 * 把一句拆成逗号级的小块；标点跟着前一块，前后不留空格。
 * 只按标点切，不改写一个字：拼回去必须和原句逐字相同。
 */
export function splitClauses(sentence) {
  const source = String(sentence ?? '')
  const out = []
  let buffer = ''
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    buffer += ch
    if (!CLAUSE_MARKS.includes(ch)) continue
    // 数字里的千分位（500,000 / 1,200）不是句内停顿
    if (ch === ',' && /[0-9]/.test(source[i - 1] ?? '') && /[0-9]/.test(source[i + 1] ?? '')) continue
    out.push(buffer)
    buffer = ''
  }
  if (buffer.trim()) out.push(buffer)
  const cleaned = out.map((piece, index) => {
    const text = piece.replace(/\s+$/, '')
    return index === 0 ? text.replace(/^\s+/, '') : text.replace(/^\s+/, '')
  }).filter(Boolean)
  return cleaned.length ? cleaned : [String(sentence ?? '').trim()]
}

/**
 * 分镜用的「拍」：先按句号切，再把过长的句子按逗号切成 4–5 秒能讲完的小块。
 *
 * 之前只用 splitSentences：一句平均 34 个汉字 ≈ 6.4 秒，一张图硬扛六秒，
 * 观众看到的节奏就是「图不动、字幕换两次」。切成逗号级小块后，
 * 句子数≈镜头数，时间轴按字数比例分配，画面才跟得上旁白。
 *
 * @param {string} text 一段旁白
 * @param {{language?: 'zh'|'en', maxLength?: number}} [options] 每拍上限：中文按字，英文按词
 * @returns {string[]} 拍；join(英文用空格/中文空串) 后与原句一致
 */
export function splitBeats(text, { language = 'zh', maxLength } = {}) {
  const en = language === 'en'
  const glue = en ? ' ' : ''
  const limit = Number(maxLength) > 0 ? Number(maxLength) : (en ? 13 : 24)
  const measure = en
    ? value => String(value).trim().split(/\s+/).filter(Boolean).length
    : value => String(value).replace(/\s+/g, '').length
  // 太短的碎片不单独占一镜：中文 8 字以下、英文 4 词以下并回相邻块（只在同一句内，不跨句）
  const minLength = en ? 4 : 8
  const beats = []
  for (const sentence of splitSentences(text)) {
    const clean = sentence.trim()
    if (!clean) continue
    if (measure(clean) <= limit) {
      beats.push(clean)
      continue
    }
    const parts = []
    let current = ''
    for (const piece of splitClauses(clean)) {
      const next = current ? `${current}${glue}${piece}` : piece
      if (current && measure(next) > limit) {
        parts.push(current)
        current = piece
      } else {
        current = next
      }
    }
    if (current) parts.push(current)
    if (parts.length > 1) {
      while (parts.length > 1 && measure(parts[parts.length - 1]) < minLength) {
        const tail = parts.pop()
        parts[parts.length - 1] = `${parts[parts.length - 1]}${glue}${tail}`
      }
      while (parts.length > 1 && measure(parts[0]) < minLength) {
        const head = parts.shift()
        parts[0] = `${head}${glue}${parts[0]}`
      }
    }
    beats.push(...parts)
  }
  return beats
}
