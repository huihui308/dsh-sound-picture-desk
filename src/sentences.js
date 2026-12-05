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
  // 整段没有句末标点：按逗号/分号切一次，避免"一句"变成 80 字的一整段
  if (picked.length <= 1) {
    const body = picked[0] ?? source
    if (body.length > 48) {
      const parts = body.split(/(?<=[，,；;：:])\s*/).map(part => part.trim()).filter(Boolean)
      if (parts.length > 1) {
        // 把太短的碎片并到前一块，别切出"他。"这种一两个字的一镜
        const merged = []
        for (const part of parts) {
          if (merged.length && (merged[merged.length - 1].length < 8 || part.length < 8)) {
            merged[merged.length - 1] += part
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
