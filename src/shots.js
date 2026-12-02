// 一句一景：把一段旁白拆成 2-4 个镜头。
// 关键不是拆得细，是拆出来的镜头别长一个样——所以景别必须交替，评论句不新出图。

export const SHOT_SIZES = ['wide', 'medium', 'close', 'detail']

export const SHOT_SYSTEM = `你是纪录片分镜师。给你一段旁白，拆成 2-4 个镜头。

规则：
1. 每个镜头标景别：wide（全景/远景）、medium（中景）、close（特写）、detail（细节物件）。
2. 相邻两镜的景别必须不同。不许连续两个 medium，也不许三个都是中景——那是同一个画面换了三张皮。
3. 评论句不新出图。判断、总结、解释、「真正决定性的是……」「这是……的反面」这类句子没有可拍的东西，
   把它挂在上一镜上（reuse: true），不要硬憋一个意象。
4. 画面描述只写看得见的东西：谁、在哪、做什么、光从哪来、机位高低、前景有什么遮挡。
   不要写情绪词（「气氛紧张」），要写让人感到紧张的具体东西（「帐幔被风吹得贴住墙」）。
5. 不要和上一段已经用过的构图重复。
6. 数量要写具体数字：「大约二十张」「只有三辆」，不写「许多」「大量」「成百上千」——形容词会被放大成失控。
7. 主体必须给尺度：占画面多少、最近的那个不能超过画面高度几分之一。
8. 指定什么能出现在哪里：坦克士兵只站陆地、船只在海上、纸上只写字——该类元素一律加排他句。
9. 每镜除 desc 外，必须单独给三段：lighting（光）、frame（机位/地平线/主体占比）、background（背景层）。评论句 reuse 时这三段留空。

输出 JSON，不要解释：
{"shots":[{"text":"这一镜对应的原文片段","shot":"wide","desc":"画面描述","lighting":"光：什么时候、哪里亮、暗部还看得见什么","frame":"骨架：机位 + 地平线位置 + 主体占画面多少","background":"背景层放什么","reuse":false}]}`

/** 拼给模型的用户消息：带上上一段用过的构图，避免撞图。 */
export function buildShotPrompt({ text, prevImage }) {
  const lines = [`旁白原文：`, text || '']
  if (prevImage) {
    lines.push('', '上一段已经用过的画面（别重复它的构图）：', String(prevImage).slice(0, 200))
  }
  return lines.join('\n')
}

/**
 * 整篇切镜：一次给几段，让模型一次切完，避免 34 次调用磨死人。
 * 每批最多 5 段，模型还能顾得上上下文。
 */
export const SHOT_BATCH = 5

export const SHOT_BATCH_SYSTEM = `你是纪录片分镜师。给你一组旁白段落，逐段拆成 2-3 个镜头。

规则：
1. 每个镜头标景别：wide（全景）、medium（中景）、close（特写）、detail（细节物件）。
2. 同一段内相邻两镜的景别必须不同。
3. 评论句不出新画面：判断、总结、解释类句子标 reuse: true，归到上一镜。
4. 画面描述只写看得见的东西：谁、在哪、做什么、光从哪来、机位高低、前景有什么遮挡。
   不写情绪词，写让人感到那个情绪的具体物件。
5. 相邻段落之间也不要撞构图——上一段用过广场全景，这一段就换个角度。
6. 数量要写具体数字：「大约二十张」「只有三辆」，不写「许多」「大量」「成百上千」——形容词会被放大成失控。
7. 主体必须给尺度：占画面多少、最近的那个不能超过画面高度几分之一。
8. 指定什么能出现在哪里：坦克士兵只站陆地、船只在海上、纸上只写字——该类元素一律加排他句。
9. 每镜除 desc 外，必须单独给三段：lighting（光）、frame（机位/地平线/主体占比）、background（背景层）。评论句 reuse 时这三段留空。

输出 JSON，不要解释：
{"segments":[{"idx":0,"shots":[{"text":"原文片段","shot":"wide","desc":"画面描述","lighting":"光","frame":"机位与占比","background":"背景","reuse":false}]}]}
其中 idx 是这段在输入里的序号。`

/** 拼一批段的输入。 */
export function buildBatchPrompt(segments) {
  return segments
    .map((row, index) => `【第 ${index} 段】\n${String(row.text ?? '').trim()}`)
    .join('\n\n')
}

/** 清洗一批结果：按 idx 对上号，景别规则与单段一致。 */
export function normalizeBatchShots(parsed, batchSize) {
  const rows = Array.isArray(parsed?.segments) ? parsed.segments : []
  const out = new Map()
  for (const row of rows) {
    const idx = Number(row?.idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= batchSize) continue
    const shots = normalizeShots({ shots: row.shots }, 3)
    if (shots.length) out.set(idx, shots)
  }
  return out
}

/** 清洗模型给的镜头：景别合法、数量 2-4、相邻景别不重复（发现重复就换一个）。 */
export function normalizeShots(parsed, limit = 4) {
  const raw = Array.isArray(parsed?.shots) ? parsed.shots : []
  const shots = []
  for (const row of raw) {
    if (!row || typeof row !== 'object') continue
    const desc = String(row.desc ?? '').trim().slice(0, 300)
    if (!desc) continue
    let shot = String(row.shot ?? '').toLowerCase()
    if (!SHOT_SIZES.includes(shot)) shot = 'medium'
    // 相邻同景别：换成一个没连着用的
    if (shots.length && shots[shots.length - 1].shot === shot) {
      shot = SHOT_SIZES.find(size => size !== shot) ?? shot
    }
    const lighting = String(row.lighting ?? '').trim().slice(0, 200)
    const frame = String(row.frame ?? '').trim().slice(0, 200)
    const background = String(row.background ?? '').trim().slice(0, 200)
    const reuse = row.reuse === true
    // 分段拼装：下游只认一个字符串字段，所以在这里就把光/骨架/背景排成段，
    // 而不是等出图时再拼——拼装函数只处理已有分段的输入。
    const prompt = reuse
      ? desc
      : [
        lighting && `Lighting: ${lighting}`,
        frame && `Frame: ${frame}`,
        `Subject: ${desc}`,
        background && `Background: ${background}`,
      ].filter(Boolean).join('\n\n')
    shots.push({
      text: String(row.text ?? '').trim().slice(0, 200),
      shot,
      desc,
      prompt,
      reuse,
    })
    if (shots.length >= limit) break
  }
  return shots
}

/** 一句一镜：一句话配一张图。旁白不按句重配，图按句出。 */
export const SENTENCE_SHOT_SYSTEM = `你是纪录片分镜师。给你几段旁白，每段已经按句号切好句子。请给每一句写一条画面提示词，一句一张，不许合并、不许改句子。

规则：
1. 一句一条提示词，数量必须和这一段的句子数完全一致；顺序与句子顺序一致。
2. 画这一句自己的内容：把这一句里的事件、动作、对象和结果写进画面，不要只画一个通用环境；相邻两句不要用同一个构图、机位或景别，避免连着几张长得一样。
3. 只写看得见的画面，每句 60–110 个汉字，尽量写全：主体是谁、几个人、正在做什么、所在环境与时间、前景遮挡或两三件关键陈设、光源方向与色温。漏掉的元素只能由模型自己补，画面就会和旁白越差越远。
4. 竖屏构图，主体偏中上，画面下部留给字幕；不要写任何文字、招牌、印章、字幕。
5. 不写风格词（电影感、胶片、画风），风格由程序追加；不写"氛围紧张"这类情绪词，写让人感到紧张的具体东西。
6. 评论句、判断句没有可拍的东西时，画它指向的事实或后果，不要硬堆空镜。
7. 时代细节用形状写：军装形制、帽型、绑腿、武器形制；不要用朝代名代替。
8. 人数与动作要写具体："只有一人"、"共三人"；不要用否定句去消除人。
9. 旁白里点名的人、地点、物件，画面描述沿用原名（班超、鄯善王、洛阳），不要改写成"一名男子""某个王城"。

只输出 JSON，不要解释：
{"segments":[{"idx":0,"prompts":["第 1 句的画面","第 2 句的画面"]}]}`

/**
 * 一句一镜的系统提示按画幅和角色锁改写。
 * 长解说默认横屏：原文那条「画面下部留给字幕」是竖屏规矩，横屏照抄会把主体顶到上半屏。
 */
export function buildSentenceShotSystem({ horizontal = false, character = '' } = {}) {
  let text = SENTENCE_SHOT_SYSTEM
  if (horizontal) {
    text = text.replace(
      '竖屏构图，主体偏中上，画面下部留给字幕',
      '横屏 16:9 构图，主体居中，四周留出空间（不要按竖屏给下部留白）',
    )
  }
  const lock = String(character ?? '').trim().slice(0, 400)
  if (lock) {
    text += `\n\n角色锁：每一句都画同一个主角——${lock}。主角的形制、比例、配色一律不许变，只改动作、朝向和所在场景；相邻两句不要给主角换装。`
  }
  return text
}

/** 拼一批段落的输入；句子带序号，模型才知道要给几句。 */
export function buildSentenceBatchPrompt(segments) {
  return (segments ?? []).map((row, index) => {
    const lines = [`【第 ${index} 段】整段：${String(row.text ?? '').trim()}`]
    ;(row.sentences ?? []).forEach((sentence, i) => lines.push(`[${i}] ${sentence}`))
    return lines.join('\n')
  }).join('\n\n')
}

/**
 * 模型漏给某句提示词时的兜底：只用这一句自己的旁白。
 *
 * 以前是「这一句 + 整段提示词」，一段里漏几条就会重复同一段长描述：
 * 连着的几张画面长得一样，而且各自那句的内容反而被压掉了。旁白再短，
 * 也比拿别的句子的描述顶替更贴近这一句。
 */
export function fallbackSentencePrompt(sentence, base = '') {
  const text = String(sentence ?? '').trim() || String(base ?? '').trim()
  return text.slice(0, 300)
}

/** 清洗模型给的逐句提示词：按 idx 对上，缺的留空由调用方兜底。 */
export function normalizeSentencePrompts(parsed, requested) {
  const rows = Array.isArray(parsed?.segments) ? parsed.segments : []
  const out = new Map()
  for (const row of rows) {
    const idx = Number(row?.idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= requested.length) continue
    const want = requested[idx].sentences.length
    const prompts = Array.isArray(row?.prompts) ? row.prompts : []
    const clean = []
    for (let i = 0; i < want; i += 1) {
      clean.push(String(prompts[i] ?? '').trim().replace(/\s+/g, ' ').slice(0, 300))
    }
    if (clean.some(Boolean)) out.set(idx, clean)
  }
  return out
}
