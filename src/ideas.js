/**
 * 选题池的生成逻辑：拼 prompt、清候选。
 * 拆出来是为了能单测——host.js 里有插件注册副作用，测试不该 import 它。
 */

export const HOOK_HINTS = {
  反常: '大家都以为 A，其实正好相反',
  因果: '一件小事，怎么演成一场崩塌',
  数字: '一个数字背后，是多少人的代价',
  消失: '某个东西为什么突然没了',
  对照: '同一时代，两个人截然相反的结局',
  逆袭: '最没希望的那个最后赢了',
}

export const IDEA_SYSTEM = `你在给一个历史科普短视频账号想选题。每条要能撑起一条 5 到 10 分钟的竖屏旁白，靠细节和因果讲，不讲大道理。

硬要求：
1. 必须是具体的事件、制度、器物或人物。禁止「XX 的历史」「XX 为什么伟大」这类通史标题。
2. 标题 22 字以内，要带钩子；角度 45 字以内，说清反常识在哪。
3. 必须能追到具体文献。source 写书名加篇名（例：《旧唐书·食货志》）。确实想不出就留空字符串，绝对不许编。
4. 不要和已有选题重复，换个说法重述也不行。
5. 只写目标地区的历史。选了日本就只给日本的事件、日本的材料、日本的史料，不许拿中国或其他地区的史实顶替。
6. 标题里的专有名词（人名、地名、器物名）必须是你确信真实存在的；不确定就换一个确定的说法，不许生造。

只输出 JSON，不要别的文字：
{"ideas":[{"title":"...","angle":"...","source":"..."}]}`

/** 拼一次生成的 user 消息：格子 + 钩子 + 已有标题。 */
export function buildIdeaPrompt({ region, era, field, hook, hooks, taken = [], count = 5 }) {
  // hooks 是数组（多选），hook 是单个字符串（兼容老调用）
  const picks = (Array.isArray(hooks) ? hooks : (hook ? String(hook).split('/') : []))
    .map(name => String(name).trim())
    .filter(Boolean)
  const hint = picks.length
    ? `${picks.map(name => `${name}（${HOOK_HINTS[name] || '不限'}）`).join('、')}，这几种角度都要有，大致平均分`
    : '不限，但要有一个抓人的切口'
  const lines = taken.map((title, index) => `${index + 1}. ${title}`).join('\n')
  const scope = [region, era, field].filter(Boolean).join(' · ') || '不限地域 / 时代 / 领域'
  const lock = region ? `地域是硬约束：所有候选都必须属于${region}的历史，一条都不能跑题。\n` : ''
  return `补这个范围：${scope}
${lock}钩子方向：${hint}

已经有这些选题，必须避开：
${taken.length ? lines : '（池子还是空的）'}

给 ${count} 条。`
}

/**
 * 新增条目的参数归一。抽出来是因为 host 里手改容易丢行——
 * 上一次就是 title 那两行被吃掉，接口直接抛 "title is not defined"。
 */
export function normalizeNewIdea(input = {}) {
  // 传 null / 非对象也要给「先写个标题」，不能抛
  const body = input && typeof input === 'object' ? input : {}
  const title = String(body.title ?? '').trim().slice(0, 120)
  if (!title) return { error: '先写个标题' }
  // 长解说候选带章节骨架：收进池子时不能丢，否则下次开工只剩一个标题
  const chapters = (Array.isArray(body.chapters) ? body.chapters : [])
    .map(name => String(name ?? '').trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 13)
  return {
    idea: {
      title,
      chapters,
      minutes: Math.max(0, Math.min(30, Math.round(Number(body.minutes) || 0))),
      thumbnail: String(body.thumbnail ?? '').trim().slice(0, 60),
      angle: String(body.angle ?? '').trim().slice(0, 300),
      kind: String(body.kind ?? 'history').slice(0, 20),
      region: String(body.region ?? '').trim().slice(0, 20),
      era: String(body.era ?? '').trim().slice(0, 20),
      field: String(body.field ?? '').trim().slice(0, 20),
      // 多钩子存成 "反常/因果"，给 40 字余量
      hook: String(body.hook ?? '').trim().slice(0, 40),
      source: String(body.source ?? '').trim().slice(0, 300),
    },
  }
}

/** 模型输出的 JSON → 干净候选列表，过滤空标题、截断超长。 */
export function normalizeIdeaCandidates(parsed, limit = 6) {
  const list = Array.isArray(parsed?.ideas) ? parsed.ideas : []
  return list
    .map(row => ({
      title: String(row?.title ?? '').trim().slice(0, 120),
      angle: String(row?.angle ?? '').trim().slice(0, 300),
      source: String(row?.source ?? '').trim().slice(0, 300),
    }))
    .filter(row => row.title)
    .slice(0, limit)
}

// ------------------------------------------------------------------ 长解说选题

/**
 * 长解说（12–22 分钟）的选题：和短视频那一套不是同一种题。
 * 基准取自 David 点赞的一批 YouTube 历史长解说（Genius History / The Entire War /
 * Stickman Shogun / Ink Explainer），共同点是「一个反常问题 + 一段完整时间线 + 10 章上下」，
 * 标题几乎都是「整个 X 的历史，为什么 Y」这种架子，而不是「XX 简介」。
 */
export const LONG_IDEA_SYSTEM = `你在给一个「用十几分钟讲完一整段历史」的长解说频道想选题。观众点进来是想一次听懂一件事，不是来听综述。

硬要求：
1. 每条能撑 12–22 分钟，拆 10–13 章；chapters 一章一句，按时间或因果推进。
2. 标题必须有钩子，并且指向具体对象。可用这几种骨架：
   - 整个 X 的历史，为什么 Y（通史 + 反常问题）
   - 为什么 X 领先了几百年，却输掉了 Y（反差）
   - 某个朝代/阶层的一天到底怎么过（日常史）
   - X 是怎么丢掉 Y 的（失败复盘）
   不要「XX 的历史」「XX 简介」这种没有钩子的标题。
3. 每一章都要落到具体事件、制度、器物或数字，不许「背景介绍」「影响深远」这种空章。
4. hook 一句话说清反常识在哪，40 字以内；thumbnail 是缩略图上那行大字，4–8 个字，摘出来也能单独成立。
5. 人名、地名、年份不确定就换成确定的说法，绝不编造。source 写书名篇名，想不出就留空。
6. 不要和已有选题重复，换个说法重述也不行。

只输出 JSON，不要别的文字：
{"ideas":[{"title":"...","hook":"...","minutes":18,"thumbnail":"...","chapters":["...","..."],"source":"..."}]}`

/** 拼长解说的选题 prompt。 */
export function buildLongIdeaPrompt({ region, era, field, taken = [], count = 3, language = 'zh' }) {
  const scope = [region, era, field].filter(Boolean).join(' · ') || '不限地域 / 时代 / 领域'
  // 英文频道（YouTube 长解说的主流写法）标题、章节、钩子全用英文，别中英混排
  const langLine = language === 'en'
    ? '语言：标题、hook、章节名、thumbnail 全部用英文写，给英语观众看。\n'
    : ''
  const lock = region ? `地域是硬约束：所有候选都必须属于${region}的历史，一条都不能跑题。\n` : ''
  const lines = taken.map((title, index) => `${index + 1}. ${title}`).join('\n')
  return `补这个范围：${scope}
${lock}${langLine}每条都是长解说：12–22 分钟，10–13 章，章与章之间要能接成一条时间线或因果链。

已经有这些选题，必须避开：
${taken.length ? lines : '（池子还是空的）'}

给 ${count} 条。`
}

/** 长解说候选的清洗：分钟数夹到 12–22，章节名去空、限 13 章。 */
export function normalizeLongIdeaCandidates(parsed, limit = 4) {
  const list = Array.isArray(parsed?.ideas) ? parsed.ideas : []
  return list
    .map(row => {
      const chapters = (Array.isArray(row?.chapters) ? row.chapters : [])
        .map(name => String(name ?? '').trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 13)
      return {
        title: String(row?.title ?? '').trim().slice(0, 120),
        angle: String(row?.hook ?? row?.angle ?? '').trim().slice(0, 300),
        hook: String(row?.hook ?? '').trim().slice(0, 300),
        thumbnail: String(row?.thumbnail ?? '').trim().slice(0, 60),
        minutes: Math.max(12, Math.min(22, Math.round(Number(row?.minutes) || 18))),
        chapters,
        source: String(row?.source ?? '').trim().slice(0, 300),
      }
    })
    .filter(row => row.title && row.chapters.length >= 3)
    .slice(0, limit)
}

