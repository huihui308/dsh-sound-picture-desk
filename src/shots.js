// 一句一景：把一段旁白拆成 2-4 个镜头。
// 关键不是拆得细，是拆出来的镜头别长一个样——所以景别必须交替，评论句不新出图。

export const SHOT_SIZES = ['wide', 'medium', 'close', 'detail']

export const SHOT_SYSTEM = `你是纪录片分镜师。给你一段旁白，拆成 2-4 个镜头。

规则：
1. 每个镜头标景别：wide（全景/远景）、medium（中景）、close（特写）、detail（细节物件）。
2. 相邻两镜的景别必须不同。不许连续两个 medium，也不许三个都是中景——那是同一个画面换了三张皮。
3. 评论句不新出图。判断、总结、解释、「真正决定性的是……」「这是……的反面」这类句子没有可拍的东西，
   把它挂在上一镜上（reuse: true），不要硬憋一个意象。
4. 画面描述只写看得见的东西：谁、在哪、做什么、光从哪来、机位高低、前景有什么遮挡；
   环境至少写 3 件具体的年代陈设/材质、2 处使用痕迹（掉漆、煤灰、磨损、污渍）、1 个现场光源，不能只写地点名词。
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
4. 画面描述只写看得见的东西：谁、在哪、做什么、光从哪来、机位高低、前景有什么遮挡；
   环境至少写 3 件具体的年代陈设/材质、2 处使用痕迹（掉漆、煤灰、磨损、污渍）、1 个现场光源，不能只写地点名词。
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
    // 这里的标签只是排版，不代表逐句结构化提示词；角色锁的判定看 Environment/Light 这类句级字段。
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
export const SENTENCE_SHOT_SYSTEM = `你是纪录片分镜师，也是生图提示词工程师。给你几段旁白，每段已经按句号切好句子。请给每一句写一条生图提示词，一句一张，不许合并、不许改句子。

生图模型没有记忆：每条提示词都必须自包含——人物长什么样、在哪、在做什么、光从哪来，全部写在这一条里，不能假设模型看过上一张图或上一段旁白。

规则：
1. 一句一条提示词，数量必须和这一段的句子数完全一致；顺序与句子顺序一致。
2. 只写这一句对应的一个定格瞬间，不要写连续动作（「拽过来又低头问」要拆成当前那一帧）；定格瞬间 = 动作峰值的那一帧，不是动作前的摆拍，也不是动作后的结果。相邻两句不要用同一个构图、机位或景别。
3. 每条提示词必须给全 5 个字段，只写看得见的东西：
   - frame：景别（全景/中景/近景/特写）+ 机位高低 + 主体占画面多少；景别对应镜头：全景 24–35mm / 中景 50mm / 近景 85mm / 特写 100mm 微距
   - subject：先写这一帧正在发生的动作和可见几何（手是张开还是握紧、物件是否已离手或悬空、物件与桌面/地面的空隙、墨点/绳圈/血迹等后果），再写点名或主要人物每出现一次就要写一次外貌（年龄体态、脸型胡须、发型头饰、服装主色与形制、标志物），每人 40–60 字；群像和背景人物只写人数、位置、服装主色与剪影，不写五官；本片固定形象按文末给定写法压缩，不要照抄整段设定。
   - 动作反例：「右手刚松开笔，笔正落向竹简」只会画出握笔写字。正例：「右手五指张开、掌心朝下、手中空无一物；一支毛笔脱手悬在案上方的半空，笔尖朝下，笔尖与竹简之间留出两指宽的空隙」。
   - 小物件动作（笔、刀、碗、绳、木牍、钱、信、印）必须让物件在画面里看得清：frame 优先近景/特写，或写明物件占画面高度至少五分之一；不要用中景/全景只拍人。
   - 手部动作不要写「抬头直视前方」「目光直视镜头」；视线看向动作发生的位置。
   - environment：地点、时间、至少 3 件具体的年代陈设/材质、2 处使用痕迹（掉漆、煤灰、磨损、污渍）、1 个现场光源；不能只写「仓库」「办公室」这类地点名词
   - foreground：前景遮挡或压边（没有就留空）
   - light：主光类型（窗光/火光/月光/阴天）+ 方向 + 色温 + 明暗比 + 暗部还看得见什么
4. 竖屏构图，主体偏中上，四周留出空间；不要写任何文字、招牌、印章、字幕。
5. 不写风格词（电影感、胶片、画风），风格由程序追加；不写"氛围紧张"这类情绪词，写让人感到紧张的具体东西。
6. 评论句、判断句没有可拍的东西时，画它指向的事实或后果，不要硬堆空镜。
7. 时代细节用形状写：军装形制、帽型、绑腿、武器形制；不要用朝代名代替。
8. 人数与动作要写具体："只有一人"、"共三人"；不要用否定句去消除人。
9. 旁白里点名的人、地点、物件，提示词沿用原名（班超、鄯善王、洛阳），不要改写成"一名男子""某个王城"。
10. 不要自行添加旁白没写到的现代物件（拉链、手表、眼镜、电线、塑料、水泥）；只有旁白明确写到才画。时代场面优先用皮革、铁、木、麻、丝绸这些材料写。
11. 每一条都必须有人或物在做一件可辨认的动作；禁止无信息帧：空房间、空白纸、空白屏幕、空盒子、只剩一块色块或一个图标、人物静止站着看向画面外。主体（至少一个人，或一件正在被操作的器物）占画面高度不少于三分之一。
12. 不许把旁白里的句子、金额、年份当招牌/字幕/界面文字画进画面：生图模型画字就是乱码方块。要表现「屏幕上出现了什么」，就画人正看着一块发光的屏幕、或手指点在屏幕上，文字留给后期。
13. 每段第 1 句用全景/远景交代空间（输入里标了【本段首镜】）；相邻两句不许同景别同机位，整段至少有一次景别跨度（全景 ↔ 特写）。

只输出 JSON，不要解释：
{"segments":[{"idx":0,"prompts":[{"frame":"景别+机位+主体占比","subject":"人物外貌与定格姿态","environment":"地点、时间、陈设","foreground":"前景遮挡","light":"光源方向与色温"}]}]}`

/**
 * 结构化逐句提示词的识别标记。
 * 这类提示词已经自带人物外貌，出图时不能再追加整段角色锁，否则同一个人会被描述两次。
 */
export const STRUCTURED_SENTENCE_PROMPT = /(^|\n)(Frame|Subject|Environment|Foreground|Light):/i

/**
 * 参考图重画时写进 desc 的「调整：…」是给画师的修改指令，不是可画的外观。
 * 拼进生图提示词前要剥掉，否则模型会把「不够繁华」当成画面内容。
 */
export function visualAnchorDesc(desc) {
  const text = String(desc ?? '')
  const at = text.search(/\s*。{0,2}\s*调整：/)
  if (at < 0) return text.trim()
  const head = text.slice(0, at).trim().replace(/[。；;，,\s]+$/, '')
  return head ? `${head}。` : ''
}

/**
 * 画幅短语 → 中文构图句。
 * 以前只分横/竖两档，4:3、1:1、21:9 都会被写成「横屏 16:9」，和实际请求尺寸打架。
 */
export function framingPhrase(aspect = '', burnSubtitles = false) {
  const text = String(aspect ?? '').toLowerCase()
  const ratio = (text.match(/\d+:\d+/) || [])[0] || ''
  const withRatio = ratio ? ` ${ratio} ` : ''
  const lower = burnSubtitles ? '，画面下部留给字幕' : ''
  if (text.includes('square')) return `方形${withRatio}构图，主体居中，四周留出空间`
  if (text.includes('vertical') || text.includes('portrait')) return `竖屏${withRatio}构图，主体偏中上${lower}`
  if (text.includes('wide') || text.includes('landscape') || text.includes('ultrawide')) {
    return `横屏${withRatio}构图，主体居中，四周留出空间`
  }
  return `构图居中，主体占画面三分之一${lower}`
}

/**
 * 写实风格的镜头/光线写法。插画风格不能照抄这四段：
 * 50mm、明暗比、暗部细节、皮肤毛孔会直接压过风格后缀，把扁平图画成半写实。
 */
const PHOTO_CLAUSES = {
  frame: '景别（全景/中景/近景/特写）+ 机位高低 + 主体占画面多少；景别对应镜头：全景 24–35mm / 中景 50mm / 近景 85mm / 特写 100mm 微距',
  subject: '先写这一帧正在发生的动作和可见几何（手是张开还是握紧、物件是否已离手或悬空、物件与桌面/地面的空隙、墨点/绳圈/血迹等后果），再写点名或主要人物每出现一次就要写一次外貌（年龄体态、脸型胡须、发型头饰、服装主色与形制、标志物），每人 40–60 字；群像和背景人物只写人数、位置、服装主色与剪影，不写五官；本片固定形象按文末给定写法压缩，不要照抄整段设定。',
  environment: '地点、时间、至少 3 件具体的年代陈设/材质、2 处使用痕迹（掉漆、煤灰、磨损、污渍）、1 个现场光源；不能只写地点名词',
  foreground: '前景遮挡或压边（没有就留空）',
  light: '主光类型（窗光/火光/月光/阴天）+ 方向 + 色温 + 明暗比 + 暗部还看得见什么',
}

/** 插画/白板/国画共用的字段写法：只写轮廓、平光、道具和地线。 */
const ILLUSTRATION_CLAUSES = {
  frame: '景别（全景/中景/近景/特写）+ 机位高低 + 主体占画面多少；不要写镜头毫米数、景深',
  subject: '先写这一帧正在发生的动作和可见几何（手是张开还是握紧、物件是否已离手或悬空、物件与桌面/地面的空隙），再写点名或主要人物每出现一次就要写一次可辨认的轮廓（头型、发型/头饰、服装大色块、标志物），每人 15–30 字；不写衣料纹理、褶皱、刺绣、金属反光、皮肤纹理、毛孔、皱纹、写实脸型；群像和背景人物只写人数、位置、服装主色与剪影，不写五官；本片固定形象按文末给定写法压缩，不要照抄整段设定。',
  environment: '地点、时间、两三件关键陈设；只写大形状，不写木纹、石纹、尘埃、反光和满屋细节',
  foreground: '前景遮挡或压边（没有就留空）；不要写虚化、景深',
  light: '光从哪边来 + 平光/柔和侧光 + 冷暖；不写明暗比、暗部细节、写实投影',
}

const ILLUSTRATION_RULES = '这是插画提示词，不是照片：不要写镜头毫米数、景深、虚化、明暗比、暗部细节、皮肤纹理、毛孔、皱纹、电影感、胶片；风格词由程序追加。细节要砍到能一笔画清：整条控制在 180 字内，人物最多 2 个、道具最多 3 件，不写纹理、反光、尘埃和复杂褶皱；细节堆多了，生图模型会转回半写实。'

const ILLUSTRATION_STYLE_NOTES = {
  flatStory: `${ILLUSTRATION_RULES} 本片是扁平矢量漫画：所有形状用统一粗黑闭合线，表面纯色平涂，无渐变无阴影；人物用几何形，五官简化。`,
  flatExplain: `${ILLUSTRATION_RULES} 本片是扁平 2D 解说插画：人物用简单几何形和纯色块，五官用点/线/简单形状，背景干净；只保留推动这一句的 2–3 件道具，不要写满屋陈设。`,
  whiteboard: `${ILLUSTRATION_RULES} 本片是白板手绘：主角是圆头火柴人，点眼、眉毛、嘴，细线身体不填色；场景只画两三件粗线道具和手绘地线；主角轮廓按角色锁写，不要给身体填色，旁白没写到服装就不要加衣服。`,
  gongbi: `${ILLUSTRATION_RULES} 本片是国画工笔：线描轮廓 + 矿物色平涂，绢本；人物五官用线描概括；不要写写实光、皮肤毛孔和电影感。`,
  comic: `${ILLUSTRATION_RULES} 本片是连环画：墨线轮廓 + 平涂，1980 年代印刷质感；人物五官用线条概括；不要写写实光、皮肤毛孔和电影感。`,
  ink: `${ILLUSTRATION_RULES} 本片是水墨写意：墨色浓淡与留白，单色为主；人物用寥寥几笔；不要写彩色、写实光、皮肤毛孔和电影感。`,
}

/** 按风格换掉五个字段的写法；写实/暗调/未知风格保持原文不动。 */
function sentenceShotSystemForStyle(style) {
  const note = ILLUSTRATION_STYLE_NOTES[style]
  if (!note) return SENTENCE_SHOT_SYSTEM
  const text = SENTENCE_SHOT_SYSTEM
    .replace(PHOTO_CLAUSES.frame, ILLUSTRATION_CLAUSES.frame)
    .replace(PHOTO_CLAUSES.subject, ILLUSTRATION_CLAUSES.subject)
    .replace(PHOTO_CLAUSES.environment, ILLUSTRATION_CLAUSES.environment)
    .replace(PHOTO_CLAUSES.foreground, ILLUSTRATION_CLAUSES.foreground)
    .replace(PHOTO_CLAUSES.light, ILLUSTRATION_CLAUSES.light)
  return text.replace('\n\n只输出 JSON', `\n11. ${note}\n\n只输出 JSON`)
}

/**
 * 一句一镜的系统提示按画幅、角色锁和固定形象改写。
 * 长解说默认横屏：原文那条「画面下部留给字幕」是竖屏规矩，横屏照抄会把主体顶到上半屏。
 * 参考图页定稿的人物/场景也要交给分镜师：生图模型没有记忆，每条提示词都得把
 * 在场人物的外貌重新写一遍，但只写可画的速写，不能把两百字设定整段抄进去。
 * style 决定用写实镜头语言还是插画语言：扁平/白板/国画继续写 50mm、明暗比
 * 会把风格后缀压过去，出图变成半写实。
 */
export function buildSentenceShotSystem(options = {}) {
  const {
    horizontal = false,
    aspect = '',
    burnSubtitles = true,
    character = '',
    appearance = '',
    anchors = [],
  } = options
  let text = sentenceShotSystemForStyle(options.style)
  // 只有显式改了画幅/字幕时才替换，默认调用必须与原文逐字一致。
  const wantsFraming = 'aspect' in options || 'horizontal' in options
    || ('burnSubtitles' in options && options.burnSubtitles !== undefined)
  if (wantsFraming) {
    const target = framingPhrase(
      aspect || (horizontal ? 'wide 16:9 cinematic framing' : 'vertical 9:16 composition'),
      burnSubtitles,
    )
    text = text.replace('竖屏构图，主体偏中上，四周留出空间', target)
  }
  const lock = String(character ?? '').trim().slice(0, 400)
  if (lock) {
    text += `\n\n角色锁：主角在场时保持一致——${lock}。主角的形制、比例、配色一律不许变，只改动作、朝向和所在场景；不在场时不要硬塞，只画旁白里的人和物；相邻两句不要给主角换装。`
  }
  // 族群/面孔是生图模型最容易走样的硬约束：写进 system prompt 的同时，
  // generateImage 还会把同一段追加到最终 prompt，双保险。
  const faceLock = String(appearance ?? '').trim().slice(0, 300)
  if (faceLock) {
    text += `\n\n外观锁：${faceLock}。每条 subject 都必须写出与外观锁一致的面孔特征（族群、肤色、五官、发型）；不要写欧美/白人面孔，也不要让不同句子换族群。`
  }
  const looks = (Array.isArray(anchors) ? anchors : [])
    .filter(row => row && row.approved && row.name && row.desc)
    // 定稿设定可能几百字，整段注入会挤掉这一批的句子；只给可画的短卡
    .map(row => ({ name: row.name, desc: compactDesc(visualAnchorDesc(row.desc), 60) }))
    .filter(row => row.desc)
  if (looks.length) {
    const perPerson = ILLUSTRATION_STYLE_NOTES[options.style] ? '15–30 字' : '40–60 字'
    const lookFields = ILLUSTRATION_STYLE_NOTES[options.style]
      ? '人物只留可画的轮廓：头型、发型/头饰、服装大色块、标志物'
      : '人物只留可画的特征：年龄体态、脸型胡须、发型头饰、服装主色与形制、标志物'
    text += `\n\n本片固定形象（画面里出现谁/哪个地点，就把这一条压缩成 ${perPerson}写进对应字段：人物写 subject，地点写 environment。${lookFields}；同一个人的写法每句保持一致，服装和随身物不能漏；不要照抄整段设定）：\n${
      looks.map(row => `- ${row.name}：${row.desc}`).join('\n')
    }`
  }
  return text
}

/**
 * 拼一批段落的输入；句子带序号，模型才知道要给几句。
 * previous 是上一批最后两镜的摘要：模型看不到上一批，规则里的「相邻段落不要撞构图」才落得了地。
 */
export function buildSentenceBatchPrompt(segments, { previous = '' } = {}) {
  const body = (segments ?? []).map((row, index) => {
    const lines = [`【第 ${index} 段】整段：${String(row.text ?? '').trim()}`]
    ;(row.sentences ?? []).forEach((sentence, i) => lines.push(
      i === 0 ? `[0] ${sentence}　【本段首镜：全景/远景，交代空间】` : `[${i}] ${sentence}`,
    ))
    return lines.join('\n')
  }).join('\n\n')
  const carry = String(previous ?? '').trim()
  if (!carry) return body
  return [
    '上一批最后几镜（别重复它们的构图与人物站位）：',
    carry.slice(0, 400),
    '',
    body,
  ].join('\n')
}

/**
 * 单句重写：只给这一句的上下文，让模型只回一条提示词。
 * 批量提示词在图多时会被上下文挤掉，某些句就退化成旁白原句；这里按句补写，
 * 但仍然带上同一段的前后句和上一镜，避免重写出一个和邻居撞构图的孤立镜头。
 */
export function buildSingleSentencePrompt({
  text,
  sentence,
  index = 0,
  total = 1,
  prevText = '',
  nextText = '',
  prevPrompt = '',
} = {}) {
  const lines = [
    `请只重写这一段里的第 ${Number(index) + 1} 句（共 ${Number(total)} 句），其他句子不要输出。`,
    `段落完整旁白：${String(text ?? '').trim()}`,
    `本句：[0] ${String(sentence ?? '').trim()}`,
  ]
  const prev = String(prevText ?? '').trim()
  const next = String(nextText ?? '').trim()
  if (prev) lines.push(`上一句旁白：${prev}`)
  if (next) lines.push(`下一句旁白：${next}`)
  const carry = String(prevPrompt ?? '').trim()
  if (carry) lines.push(`上一句已经用过的画面（不要重复构图，人物造型保持一致）：\n${carry.slice(0, 500)}`)
  lines.push('按系统规则只输出这一句：{"segments":[{"idx":0,"prompts":[{"frame":"…","subject":"…","environment":"…","foreground":"…","light":"…"}]}]}')
  return lines.join('\n\n')
}

/**
 * 模型漏给某句提示词时的兜底：用这一句自己的旁白当 Subject，
 * 骨架/环境/光借同段相邻镜，避免退化成一句没有景别、没有光的旁白。
 * 没有相邻镜可借时仍只返回原句，不凭空编场景。
 */
export function fallbackSentencePrompt(sentence, base = '', context = {}) {
  const text = String(sentence ?? '').trim() || String(base ?? '').trim()
  if (!text) return ''
  const frame = String(context?.frame ?? '').trim()
  const environment = String(context?.environment ?? '').trim()
  const light = String(context?.light ?? '').trim()
  if (!frame && !environment && !light) return text.slice(0, 300)
  return composeSentencePrompt({
    frame: frame || '中景，机位平视，主体占画面三分之一',
    subject: text,
    environment,
    light: light || '自然侧光，中性色温',
  })
}

/**
 * 逐句提示词上限：5 个字段都写全后的总长度。
 * 字段预算合计 740 + 标签约 52，必须留得下 Light —— 旧上限 500 会从尾部把光整段截掉。
 */
export const SENTENCE_PROMPT_MAX = 800

const SENTENCE_FIELD_MAX = {
  frame: 120,
  subject: 300,
  environment: 130,
  foreground: 70,
  light: 120,
}

/** 从拼好的结构化提示词里拆回字段；不是结构化格式就返回空对象。 */
export function parseSentencePrompt(value) {
  const text = String(value ?? '').trim()
  if (!text) return {}
  const fields = {}
  for (const line of text.split(/\n+/)) {
    const hit = /^(Frame|Subject|Environment|Foreground|Light):\s*(.*)$/i.exec(line.trim())
    if (!hit) continue
    fields[hit[1].toLowerCase()] = hit[2].trim()
  }
  return fields
}

const VAGUE_QUANTITY = /许多|大量|成百上千|无数|众多/
const NEGATIVE_SUBJECT = /没有[^，。；\n]{0,8}(士兵|军队|人|船|车)|空无一人/
const SHOT_SIZE_WORDS = /全景|远景|中景|近景|特写|wide|medium|close|detail/i

// 瞬态动作：只写「刚松开/正落向」这类事件，图像模型会退化成最常见的持握姿态。
// 只收高置信度的动作，避免「放下/摆/扶」这类持续或半持续动作把补切按钮刷满。
const TRANSIENT_ACTION = /扔|掷|甩|松开(?!的)|脱手(?!的)|落向|拔出|砍|按倒/
// 可画的定格几何：手型、物件离手/悬空、物件与接触面之间的空隙、可见后果。
const ACTION_GEOMETRY = /五指|掌心|手中空|空无一物|手中没有|手里空|悬空|半空|笔尖|刀尖|接触|空隙|缝隙|墨点|溅|绳圈|绕腕|血|衣摆|脚印|投影|压住|反拧|贴地|横在|抵在|架在/

/**
 * 动作可画性检查：Subject 里有瞬态动作，却没有写出手型/离手/悬空/空隙等可见状态。
 * 只查 Subject；Environment 里的「血/绳」不能抵消动作本身的缺失。
 */
export function actionVisibilityIssue(subject) {
  const text = String(subject ?? '').trim()
  if (!text) return null
  if (!TRANSIENT_ACTION.test(text)) return null
  if (ACTION_GEOMETRY.test(text)) return null
  return 'action-not-visible'
}

const HARD_SENTENCE_FIELDS = ['frame', 'subject', 'environment', 'light']

/**
 * 出图前的硬质检：这条提示词能不能真的拿去生图。
 * 硬项（返回后必须补切）：不是五段式、缺 Frame/Subject/Environment/Light、Subject 为空或直接抄旁白。
 * Foreground、景别、动作几何、模糊数量都只算软提示，不拦出图。
 */
export function sentencePromptRepairIssues(prompt, sentence = '') {
  const text = String(prompt ?? '').trim()
  const fields = parseSentencePrompt(text)
  if (!Object.keys(fields).length) return ['plain-prompt']
  const issues = []
  for (const field of HARD_SENTENCE_FIELDS) {
    if (!fields[field]) issues.push(`missing-${field}`)
  }
  const subject = String(fields.subject ?? '').trim()
  const line = String(sentence ?? '').trim()
  if (subject && line && (subject === line || (subject.length >= 20 && line.startsWith(subject)))) {
    issues.push('subject-copied')
  }
  return issues
}

/** 本地质检：不花钱，把「字段缺项 / 缺景别 / 模糊数量 / 否定句」标出来。 */
export function auditSentencePrompt(value) {
  const fields = value && typeof value === 'object' && !Array.isArray(value)
    ? {
        frame: String(value.frame ?? '').trim(),
        subject: String(value.subject ?? '').trim(),
        environment: String(value.environment ?? '').trim(),
        foreground: String(value.foreground ?? '').trim(),
        light: String(value.light ?? '').trim(),
      }
    : parseSentencePrompt(value)
  const issues = []
  if (!fields.frame) issues.push('missing-frame')
  if (!fields.subject) issues.push('missing-subject')
  if (!fields.environment) issues.push('missing-environment')
  if (!fields.light) issues.push('missing-light')
  if (fields.frame && !SHOT_SIZE_WORDS.test(fields.frame)) issues.push('missing-shot-size')
  const actionIssue = actionVisibilityIssue(fields.subject)
  if (actionIssue) issues.push(actionIssue)
  const all = Object.values(fields).join(' ')
  if (VAGUE_QUANTITY.test(all)) issues.push('vague-quantity')
  if (NEGATIVE_SUBJECT.test(all)) issues.push('negative-phrasing')
  return issues
}

/** 把长设定压成可注入的短卡：优先在标点处收尾，不切在词中间。 */
export function compactDesc(desc, max = 60) {
  const text = String(desc ?? '').trim().replace(/\s+/g, ' ')
  if (!text) return ''
  if (text.length <= max) return text
  const head = text.slice(0, max)
  const cut = Math.max(
    head.lastIndexOf('，'),
    head.lastIndexOf('。'),
    head.lastIndexOf('；'),
    head.lastIndexOf('、'),
  )
  const kept = cut >= Math.floor(max * 0.4) ? head.slice(0, cut) : head
  return kept.trim().replace(/[，。；、\s]+$/, '')
}

/** 单字段清洗：压成一行、去掉首尾空白。 */
function promptField(value, max) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
}

/**
 * 把模型给的一条逐句提示词拼成一段可读文本。
 *
 * 新格式是 { frame, subject, environment, foreground, light }；老格式是纯字符串。
 * 两种都收，因为重跑历史项目时可能命中旧数据或模型偶发退回纯文本。
 */
export function composeSentencePrompt(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const parts = []
    const push = (label, value, max) => {
      const text = promptField(value, max)
      if (text) parts.push(`${label}: ${text}`)
    }
    push('Frame', raw.frame, SENTENCE_FIELD_MAX.frame)
    push('Subject', raw.subject, SENTENCE_FIELD_MAX.subject)
    push('Environment', raw.environment, SENTENCE_FIELD_MAX.environment)
    push('Foreground', raw.foreground, SENTENCE_FIELD_MAX.foreground)
    push('Light', raw.light, SENTENCE_FIELD_MAX.light)
    return parts.join('\n').slice(0, SENTENCE_PROMPT_MAX)
  }
  return promptField(raw, SENTENCE_PROMPT_MAX)
}

/** 一串里哪几句还没有提示词。自动补问和日志都靠它。 */
export function missingSentenceIndexes(prompts, count) {
  const list = Array.isArray(prompts) ? prompts : []
  const missing = []
  for (let i = 0; i < count; i += 1) {
    if (!String(list[i] ?? '').trim()) missing.push(i)
  }
  return missing
}

/** 补问结果并回已有结果：新给的优先，没给的保留旧值，避免越补越少。 */
export function mergeSentencePrompts(previous, next) {
  const before = Array.isArray(previous) ? previous : []
  const after = Array.isArray(next) ? next : []
  const length = Math.max(before.length, after.length)
  return Array.from({ length }, (_, i) =>
    String(after[i] ?? '').trim() || String(before[i] ?? '').trim())
}

/**
 * 模型仍可能抄「竖屏构图 / 下方留白」的老规则。
 * 出图前按真实画幅改写构图句；字幕没开时不再要求给下部留白。
 * 结构化提示词用换行分段，这里只压行内空白，不能把换行也抹掉。
 */
export function normalizeFraming(prompt, options = {}) {
  const opts = typeof options === 'boolean' ? { horizontal: options } : (options ?? {})
  let text = String(prompt ?? '')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
  const hasFraming = opts.horizontal === true || Boolean(opts.aspect) || opts.burnSubtitles !== undefined
  if (!hasFraming) return text
  const burnSubtitles = opts.burnSubtitles !== false
  const target = framingPhrase(
    opts.aspect || (opts.horizontal ? 'wide 16:9 cinematic framing' : 'vertical 9:16 composition'),
    burnSubtitles,
  )
  // 只替换「方向 + 构图」短语和紧跟其后的纯构图套话，不能一路吃到行尾：
  // 逐句提示词常用逗号串、没有句号，吃满会把后面的人物、动作和光线整段吞掉。
  text = text.replace(
    /(?:竖屏|横屏|方形|方图)\s*(?:\d+:\d+\s*)?构图(?:[，,]\s*(?:主体偏中上|人物偏中上|主体居中|四周留出空间|画面下部留给字幕|画面下部留白|下部留白|下方留白)\s*)*/g,
    target,
  )
  if (!burnSubtitles) {
    text = text
      .replace(/[，,]?\s*(画面)?下部(留白|留给字幕)/g, '')
      .replace(/[，,]?\s*下方留白/g, '')
  }
  return text.trim()
}

/** 清洗模型给的逐句提示词：按 idx 对上，缺的留空由调用方兜底。 */
export function normalizeSentencePrompts(parsed, requested, { horizontal = false, aspect = '', burnSubtitles } = {}) {
  const rows = Array.isArray(parsed?.segments) ? parsed.segments : []
  const out = new Map()
  for (const row of rows) {
    const idx = Number(row?.idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= requested.length) continue
    const want = requested[idx].sentences.length
    const prompts = Array.isArray(row?.prompts) ? row.prompts : []
    const clean = []
    for (let i = 0; i < want; i += 1) {
      // 没传 burnSubtitles 时不触发画幅改写，保持老调用方的行为
      clean.push(normalizeFraming(composeSentencePrompt(prompts[i]), { horizontal, aspect, burnSubtitles }))
    }
    if (clean.some(Boolean)) out.set(idx, clean)
  }
  return out
}
