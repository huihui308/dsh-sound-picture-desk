// 生图提示词按意见修改：用户说的是人话（「人太小了」「纸太多了」「坦克跑到水里了」），
// 这里把它翻成某一字段的定点补丁，不整段重写。
//
// 为什么不整段重写：七张实测下来，整段重写等于重开一局——原来对的部分也会漂。
// 定点改的好处是可控、可回滚，还能看出哪条反馈真的生效。
import { callModel, extractJson } from './llm.js'

/** 可以单独改的字段。style 是风格名，其余是提示词分段。 */
export const EDITABLE_FIELDS = ['style', 'lighting', 'frame', 'subject', 'background', 'body']

export const FIELD_LABEL = {
  style: '风格',
  lighting: '光（Lighting）',
  frame: '骨架（Frame：机位/地平线/占比）',
  subject: '主体（Subject）',
  background: '背景（Background）',
  body: '正文描述',
}

/**
 * 症状 → 字段的启发式映射。
 * 用途有两个：给模型一个先验，避免它把「人太小」改到「光」上去；
 * 以及本地预检——模型没给字段时，靠这个兜底选一个。
 * 这张表是要随项目长的：每遇到一种新说法，加一行。
 */
export const SYMPTOM_RULES = [
  // 光类排最前：用户常把「看不清」和明暗一起说，先判是不是在说光
  { test: /太暗|太亮|看不清细节|光线|光源|发光/, field: 'lighting', tactic: '写成「暗但看得清」：dim but everything stays readable，并点明哪些细节仍要画出来' },
  { test: /太小|太小了|太矮|不够大|模糊|糊/, field: 'subject', tactic: '换算成占比：no taller than a fifth of the frame；同时保证 clearly drawn' },
  { test: /太大|占满|撑满|挡住/, field: 'subject', tactic: '缩小：no wider than a third of the frame' },
  { test: /太多|太密|夸张|铺满|密密麻麻/, field: 'subject', tactic: '换具体数字 + 限定范围：about two dozen, covering only the corner' },
  { test: /太少|太空旷|不够多/, field: 'subject', tactic: '给数字同时给边界，别只写 more' },
  { test: /跑到水里|下水|位置不对|应该在|放错/, field: 'subject', tactic: '加排他条款：keep every X on dry ground, never on the water' },
  { test: /太写实|不够卡通|太真|太立体|有质感|太精致/, field: 'style', tactic: '改风格并删掉中段的质感词（chipped/scratched/engraved/metallic）' },
  { test: /太挤|太空|构图|视角|机位|歪了|地平线/, field: 'frame', tactic: '改机位、地平线位置或主体占比' },
  { test: /背景|后面|远处/, field: 'background', tactic: '只动背景层' },
]

/** 本地预检：从用户的话里猜它大概在说哪个字段（猜不出返回 null，交给模型判断）。 */
export function suggestField(feedback) {
  const text = String(feedback ?? '')
  const hit = SYMPTOM_RULES.find(rule => rule.test.test(text))
  return hit ? { field: hit.field, tactic: hit.tactic } : null
}

const SYSTEM = [
  '你是插画提示词的修改工。用户对一张已生成的图不满意，会给你当前提示词和一句人话意见。',
  '你的任务：把它变成针对某个字段的补丁，而不是重写整段提示词。',
  '',
  '硬规则：',
  '1. 只改用户点名的部分，其他字段一个字都别动。',
  '2. 用户说大小/多少，必须换算成具体数字或占比，不许保留「许多」「太大」这类词。',
  '3. 用户说位置不对，加排他条款（only on X / never on Y），不要靠换个形容词。',
  '4. 用户说太写实/不够卡通，要同时删掉当前提示词里的质感词（chipped / scratched / engraved / metallic / textured）。',
  '5. 用户说看不清，优先提高占比，其次才加「清晰」描述——占比不够时，形容词救不回来。',
  '6. 改完检查一遍：新写法会不会改变用户没提到的部分？会，就把范围收窄。',
  '7. find 必须是该字段里完整的一段原文（整句给全），不要只给半句——片段替换会在末尾留下断肢。',
  '',
  '只输出 JSON，不要解释，不要 Markdown 代码块。',
].join('\n')

function currentPromptRows(current) {
  const rows = []
  for (const field of EDITABLE_FIELDS) {
    const value = String(current?.[field] ?? '').trim()
    if (value) rows.push(`${FIELD_LABEL[field]}：${value}`)
  }
  return rows.join('\n')
}

function shapeJson(spec) {
  const shape = {
    patches: [
      { field: 'subject', find: '要替换掉的原文片段', replace: '替换成的新写法' },
      { field: 'style', find: '', replace: '只有需要换风格时才加这条，replace 填风格 id' },
    ],
    reason: '一句话说明改了什么',
    risk: '这次改动可能带歪用户没提到的什么地方（没有就写空串）',
  }
  if (!spec?.allowStyle) shape.patches.splice(1, 1)
  return JSON.stringify(shape, null, 2)
}

export function buildRevisePrompt({ current, feedback, hint }) {
  const lines = [
    '当前提示词分段：',
    currentPromptRows(current) || '（空）',
    '',
    '用户的意见：',
    String(feedback ?? '').trim(),
  ]
  if (hint?.field) {
    lines.push('', `本地预判：这条意见大概在说「${FIELD_LABEL[hint.field]}」，可用手法：${hint.tactic}`)
  }
  lines.push('', '按下面的 JSON 结构输出补丁：', shapeJson({ allowStyle: true }))
  return lines.join('\n')
}

/**
 * 模型常把字段写成首字母大写、英文别名，或照抄提示词里的中文标签；
 * 统一归一到 EDITABLE_FIELDS 里的名字，别让合法补丁因为大小写被静默丢掉。
 */
const FIELD_ALIAS = {
  light: 'lighting',
  lighting: 'lighting',
  frame: 'frame',
  framing: 'frame',
  subject: 'subject',
  background: 'background',
  body: 'body',
  style: 'style',
  // FIELD_LABEL 括号前的中文名
  风格: 'style',
  光: 'lighting',
  骨架: 'frame',
  主体: 'subject',
  背景: 'background',
  正文: 'body',
  正文描述: 'body',
}

function canonicalField(value) {
  const raw = String(value ?? '').trim().toLowerCase()
  if (!raw) return ''
  // 「光（Lighting）」这种照抄标签的写法：取括号前的名字
  const head = raw.split(/[（(]/)[0].trim()
  return FIELD_ALIAS[raw] ?? FIELD_ALIAS[head] ?? ''
}

/** 收窄补丁：只留允许的字段，丢掉空补丁，并报告不认识的字段便于排查。 */
export function normalizePatches(parsed) {
  const raw = Array.isArray(parsed?.patches) ? parsed.patches : []
  const patches = []
  const warnings = []
  for (const row of raw) {
    const rawField = String(row?.field ?? '').trim()
    const field = canonicalField(rawField)
    const find = String(row?.find ?? '').trim()
    const replace = String(row?.replace ?? '').trim()
    if (!field) {
      if (rawField) warnings.push(`补丁字段「${rawField}」不认识，已丢弃`)
      continue
    }
    if (!replace) continue
    // style 字段不需要 find：它换的是风格 id
    if (field !== 'style' && !find) continue
    patches.push({ field, find, replace })
  }
  return {
    patches,
    reason: String(parsed?.reason ?? '').trim(),
    risk: String(parsed?.risk ?? '').trim(),
    warnings,
  }
}

/** 把补丁应用到一份分段提示词上，返回新的分段。find 找不到就原样保留并在 misses 里报告。 */
export function applyPatches(current, patches) {
  const next = { ...(current ?? {}) }
  const misses = []
  for (const patch of patches) {
    if (patch.field === 'style') {
      next.style = patch.replace
      continue
    }
    const text = String(next[patch.field] ?? '')
    if (!patch.find) {
      next[patch.field] = patch.replace
      continue
    }
    if (!text.includes(patch.find)) {
      misses.push({ field: patch.field, find: patch.find })
      continue
    }
    next[patch.field] = text.replace(patch.find, patch.replace)
  }
  return { next, misses }
}

/**
 * 冲突复查：这几条是从实测翻车记录里抄下来的，只挑确定会出事的。
 * 返回空数组表示没发现问题。
 */
export function checkConflicts(current, patches) {
  const warnings = []
  const touched = new Set(patches.map(p => p.field))
  const allText = [
    ...Object.entries(current ?? {}).map(([, v]) => String(v ?? '')),
    ...patches.map(p => p.replace),
  ].join(' ')

  // 写「路」会让人物自动沿路排队，实测过两次
  if (/dirt track|road|path/i.test(allText) && touched.has('subject')) {
    warnings.push('提示词里出现了 road / track / path：人物很可能自动沿路排成一队。要地面细节请改用 mud / puddles / weeds。')
  }
  // 数量词失控
  if (/\b(hundreds|thousands|countless|many|numerous)\b/i.test(patches.map(p => p.replace).join(' '))) {
    warnings.push('用了模糊数量词（hundreds/many），模型会放大成失控的量。换成具体数字。')
  }
  // 质感词会把扁平风格带成写实
  const styleId = patches.find(p => p.field === 'style')?.replace || current?.style
  if (styleId === 'flatStory' && touched.has('subject') && /(chipped|scratched|engraved|metallic|textured|realistic)/i.test(patches.map(p => p.replace).join(' '))) {
    warnings.push('主体改动里带了质感词，扁平风格会被带成写实。风格为 flatStory 时必须删掉。')
  }
  return warnings
}

/** 一步到位：给意见 → 出提案（不落盘）。 */
export async function reviseImagePrompt(ctx, { current, feedback, route, signal, call = callModel }) {
  const hint = suggestField(feedback)
  const reply = await call(ctx, {
    system: SYSTEM,
    user: buildRevisePrompt({ current, feedback, hint }),
    maxTokens: 2000,
    route,
    signal,
  })
  const text = typeof reply === 'string' ? reply : reply?.text
  if (typeof text !== 'string' || !text.trim()) throw new Error('模型没有返回提示词修改提案')
  const parsed = extractJson(text)
  const proposal = normalizePatches(parsed)
  // 一个补丁都没剩下时不能当成功返回：原文没变、misses 也为空，调用方会误以为「已经改好」
  if (!proposal.patches.length) {
    const hintText = proposal.warnings.length ? `（${proposal.warnings.join('；')}）` : ''
    throw new Error(`模型没有给出可应用的补丁${hintText}`)
  }
  const { next, misses } = applyPatches(current, proposal.patches)
  const warnings = [...proposal.warnings, ...checkConflicts(current, proposal.patches)]
  return { ...proposal, next, misses, warnings, hint }
}
