// 持久化：$DSH_HOME/sound-picture-desk/state.json。桌面端与 Web 端读同一份数据，
// 所以「读—改—写」全程持锁（state.json.lock），避免两个 Host 进程互相覆盖。
import { chmod, mkdir, open, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import { homedir, hostname } from 'node:os'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { normalizePublish } from './publish/rules.js'
import { structureOf } from './structures.js'
import { normalizeStoryRow, storyIdFor, storyKeyOf, topicDisplayTitle } from './stories.js'

export function dshHome(env = process.env) {
  return env.DSH_HOME || join(homedir(), '.dsh')
}

export function newId(prefix = 'id') {
  return `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 12)}`
}

/** 成片流水线的阶段，顺序即推进顺序。 */
export const STAGES = ['idea', 'scripted', 'anchors', 'voiced', 'imaged', 'rendered']

export const STAGE_LABEL = {
  idea: '选题',
  scripted: '稿子',
  anchors: '参考图',
  voiced: '旁白',
  imaged: '分镜图',
  rendered: '成片',
}

export const DEFAULT_SETTINGS = {
  voice: '白桦',
  tone: 'storyteller',
  visualStyle: 'cinematic',
  // 20 秒一段：约 84 字，讲清一个事件，画面 20 秒换一次。
  // 40 秒是初版拍的脑袋数，实测一段塞得进两件事，画面看着像不动。
  segmentSeconds: 20,
  trashDays: 7,
  theme: 'warm',
  renderWorkers: 0,
  coverInVideo: true,
  // 片尾卡：长解说/横屏默认在正片后接一张订阅卡；竖屏短片不加
  endCard: true,
  width: 1080,
  height: 1920,
  imageWidth: 1152,
  imageHeight: 2048,
  // 定稿人物图当生图参考：只在本机端点生效（平台通道走纯文生图），每镜最多 1 张
  anchorRefs: true,
  // 风格板：按画风一张无人物参考图，生图时挂在参考图第一位。
  // 默认关：实测参考图里的几何/色块会被模型当场景元素重复画进分镜；
  // 需要时在项目设置里显式打开（或直接给 styleRef）。
  styleSheet: false,
  styleRef: '',
  // 一句一镜：出图前把每段按句切开；老项目没有这个字段时仍按段出图
  shotMode: 'segment',
  // 长解说快剪：单镜超过这个秒数就复用同图重新起幅，0 = 关闭
  shotMaxSeconds: 0,
  // 体裁：short = 竖屏短视频（默认），long = 长解说（10–30 分钟，先大纲再扩写）
  format: 'short',
  // 角色锁：写进每张图的提示词，跨几百镜保持一致；空 = 不锁
  character: '',
  // 外观锁：族群/面孔/年龄这类硬约束，单独成字段，结构化逐句提示词也会追加
  appearance: '',
  burnSubtitles: false,
  // 响度归一：成片默认抬到 -14 LUFS，短视频和长解说都更接近平台播放电平
  normalizeAudio: true,
  kenBurns: false,
  // 默认轮换运镜：静图最容易「每镜都往中心推」，一条 15 分钟的片子看到第三段就腻
  motion: 'auto',
  grade: 'none',
  transition: 'none',
  // 片头标题卡默认开：成片第一帧就是标题，不至于直接进第一句台词
  intro: 'title',
  // 背景音乐：文件放在 $DSH_HOME/sound-picture-desk/assets/bgm/，这里只存文件名
  bgm: '',
  bgmVolume: 0.18,
  bgmDuck: true,
  imageEndpoint: 'http://127.0.0.1:30021/v1',
  imageModel: 'qwen-image-2.1-turbo',
  // 封面底图单独一条通道：默认 MiniMax H3-Image，密钥在 secrets.coverImageKey
  coverImageEndpoint: 'https://api.minimaxi.com/v1',
  coverImageModel: 'MiniMax-H3-Image-Highspeed',
  ttsEndpoint: 'https://token-plan-cn.xiaomimimo.com/v1',
  ttsModel: 'mimo-v2.5-tts',
  // 服务商决定请求协议：mimo 走 chat/completions，minimax 走 t2a_v2
  ttsProvider: 'mimo',
  ttsGroupId: '',
  // 旁白语速：1 = 原速；MiniMax 官方范围 0.5–2。长解说常用 0.92–0.96 压节奏。
  ttsSpeed: 1,
}

/** 每条时间轴分段都要齐了才算进入下一阶段，所以阶段是派生的，不单独存。 */
export function stageOf(item) {
  const segments = Array.isArray(item?.segments) ? item.segments : []
  if (!segments.length) return 'idea'
  if (item?.render?.path) return 'rendered'
  const allVoiced = segments.every(row => row.audioPath && row.audioSecs > 0)
  // 一句一镜的段要每一句都有图；没有 shots 的老项目仍按段判
  const allImaged = segments.every(row => (Array.isArray(row.shots) && row.shots.length
    ? row.shots.every(shot => shot.imagePath)
    : row.imagePath))
  if (allVoiced && allImaged) return 'imaged'
  if (allVoiced) return 'voiced'
  return 'scripted'
}

export function emptyState() {
  return { version: 1, settings: { ...DEFAULT_SETTINGS }, items: [], ideas: [], series: [], groups: [], stories: [] }
}

/**
 * 通道（发布去向）挂在系列上：一个题目在 B站 / YouTube / 小红书 各是一条系列，
 * 各自的尺寸、语言、时长、结构都不同，所以规格留在系列这里，题目层不复制。
 */
export const CHANNEL_PLATFORMS = ['bilibili', 'youtube', 'xiaohongshu', 'x', 'other']

/**
 * 从系列名认通道：名字里带平台名的系列自动落到那个平台。
 * 认不出算 other——用户加通道时也能显式指定，这里只负责老数据与省事场景。
 */
export function platformOfName(name = '') {
  const text = String(name)
  if (/youtube|\[?yt\]?/i.test(text)) return 'youtube'
  if (/小红书|xiaohongshu|redbook|xhs/i.test(text)) return 'xiaohongshu'
  if (/b\s*站|bilibili|哔哩/i.test(text)) return 'bilibili'
  if (/(^|[｜|\s])x([｜|\s]|$)/i.test(text)) return 'x'
  return 'other'
}

/** 「案发之后｜B站完整版」→「案发之后」；没有分隔符就整串。 */
export function groupNameFromSeries(name = '') {
  const text = String(name)
  const cut = text.search(/[｜|]/u)
  return (cut > 0 ? text.slice(0, cut) : text).trim().slice(0, 80)
}

/** 题目（系列之上的分组层）：只放跨通道共享的东西——名字、一句话、母题。 */
export function normalizeGroupRow(row = {}) {
  const name = String(row.name ?? '').trim().slice(0, 80)
  if (!name) return null
  const raw = String(row.id ?? '').trim()
  // 手工改过 state.json 的 id 不合规时重新发号，别把整条系列丢掉
  const id = /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : newId('gr')
  return {
    id,
    name,
    brief: String(row.brief ?? '').trim().slice(0, 300),
    motif: String(row.motif ?? '').trim().slice(0, 80),
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
    updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : '',
  }
}

function clampSeriesInt(value, min, max, fallback) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}

/** 系列只保存共享默认值；分集仍是 items，不能在这里复制项目正文或媒体。 */
export function normalizeSeriesRow(row = {}) {
  const id = String(row.id ?? '').trim()
  const name = String(row.name ?? '').trim().slice(0, 80)
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !name) return null
  const format = row.format === 'short' ? 'short' : 'long'
  const groupId = String(row.groupId ?? '').trim()
  return {
    id,
    name,
    // 所属题目（系列之上的分组层）；空 = 还没归到任何题目，主页按单通道题目显示
    groupId: /^[A-Za-z0-9_-]{1,64}$/.test(groupId) ? groupId : '',
    // 这条系列在题目里对应的通道；没填就从名字认
    platform: CHANNEL_PLATFORMS.includes(row.platform) ? row.platform : platformOfName(name),
    brief: String(row.brief ?? '').trim().slice(0, 300),
    motif: String(row.motif ?? '').trim().slice(0, 80),
    language: row.language === 'en' ? 'en' : 'zh',
    format,
    targetMinutes: clampSeriesInt(row.targetMinutes, 1, 30, format === 'long' ? 14 : 5),
    structure: format === 'long' ? structureOf(row.structure).id : '',
    segmentSeconds: clampSeriesInt(row.segmentSeconds, 12, 90, format === 'long' ? 90 : 20),
    visualStyle: String(row.visualStyle ?? '').trim().slice(0, 40) || (format === 'long' ? 'flatExplain' : 'cinematic'),
    width: Math.round(clampSeriesInt(row.width, 240, 4320, format === 'long' ? 1920 : 1080) / 2) * 2,
    height: Math.round(clampSeriesInt(row.height, 240, 4320, format === 'long' ? 1080 : 1920) / 2) * 2,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
    updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : '',
  }
}


/**
 * 把项目自动归并成故事：一个题 + 一支片。
 *
 * 归并规则：
 * 1. 按「系列（题）× 题面键」分组；派生项目跟源项目的题面走，
 *    所以中英文版本落进同一个故事，不会因为题面不同裂成两个。
 * 2. 母版选中文横屏长解说（事实、人物、意象都在它身上）；没有就退回横屏中文。
 * 3. 剩下的按平台分版本：英文派生 → YouTube，竖屏 → 小红书，横屏中文 → B站。
 * 4. 母版按过审判据自动定稿：合格才算放行派生，不合格的打回待审。
 */
function migrateStories(state) {
  const items = state.items.filter(item => !item.deletedAt)
  const byId = new Map(items.map(item => [item.id, item]))
  // 母版进回收站也算「项目还在」：软删只是打个时间戳，7 天内随时能还原。
  // 按存活项目筛的话，删母版那一次读就会把整条故事（含 approvedAt）丢掉，
  // 还原回来只剩一条空故事，过审门禁凭空重置；同批变体也会掉出故事、散进主页未归组。
  const allById = new Map(state.items.map(item => [item.id, item]))
  const seriesById = new Map((state.series ?? []).map(row => [row.id, row]))
  const groupById = new Map((state.groups ?? []).map(row => [row.id, row]))
  const live = state.stories.filter(row => row.masterId && allById.has(row.masterId))
  const liveIds = new Set(live.map(row => row.id))
  const claimed = new Set(live.map(row => row.masterId))
  // 已经挂在活故事上的项目不再重新分桶。派生出来的版本没有 seriesId，
  // 重新分桶会落到下面「没归组」的分支，把 storyId 抹掉。
  for (const item of items) {
    if (item.storyId && liveIds.has(item.storyId)) claimed.add(item.id)
  }
  // 母版的 storyId 由它身上那条故事反填：故事在、母版没挂 storyId 时两个字段会各说各话，
  // 散件过滤和「项目已被认领」的判断都会认错（母版在回收站里时 byId 里没有它，不动）
  for (const row of live) {
    const master = byId.get(row.masterId)
    if (master && master.storyId !== row.id) master.storyId = row.id
  }

  // 项目归到哪支片：题面键（跟着派生根）
  const keyOf = item => {
    const series = seriesById.get(item.seriesId)
    const groupId = series?.groupId && groupById.has(series.groupId) ? series.groupId : ''
    return `${groupId}::${storyKeyOf(item, byId)}`
  }
  const buckets = new Map()
  for (const item of items) {
    if (claimed.has(item.id)) continue
    const key = keyOf(item)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(item)
  }

  const created = []
  for (const [, bucket] of buckets) {
    // 只归到某个题下的项目才成故事；没归组的项目还是主页的散件
    const groupId = keyOf(bucket[0]).split('::')[0]
    if (!groupId) {
      for (const item of bucket) delete item.storyId
      continue
    }
    const master = pickMaster(bucket)
    if (!master) {
      for (const item of bucket) delete item.storyId
      continue
    }
    const story = normalizeStoryRow({
      id: storyIdFor(master.id),
      groupId,
      title: topicDisplayTitle(master),
      brief: String(master.angle ?? '').trim() || String(groupById.get(groupId)?.brief ?? ''),
      motif: String(groupById.get(groupId)?.motif ?? ''),
      masterId: master.id,
      approvedAt: '',
      createdAt: master.createdAt ?? '',
      updatedAt: master.updatedAt ?? '',
    })
    for (const item of bucket) {
      item.storyId = story.id
      if (item.id === master.id) {
        delete item.variantPlatform
        continue
      }
      item.variantPlatform = platformOfVariant(item)
    }
    created.push(story)
  }
  state.stories = [...live, ...created].map(normalizeStoryRow).filter(Boolean)
  // 故事引用的项目彻底没了（连回收站里都没有）才撤掉故事；在回收站里的母版还原得回来
  state.stories = state.stories.filter(row => allById.has(row.masterId))
}

/** 母版优先选中文横屏长解说：事实、人物锚点、意象都在它身上。 */
function pickMaster(bucket) {
  const landscape = item => Number(item.settings?.width) > Number(item.settings?.height)
  const portrait = item => Number(item.settings?.height) > Number(item.settings?.width)
  const isLong = item => item.format === 'long' || item.settings?.format === 'long'
  const zh = item => (item.language ?? 'zh') !== 'en'
  return bucket.find(item => zh(item) && landscape(item) && isLong(item))
    ?? bucket.find(item => zh(item) && landscape(item))
    ?? bucket.find(item => zh(item))
    ?? bucket[0]
}

/** 版本归哪个平台：英文派生 → YouTube，竖屏 → 小红书，横屏中文 → B站。 */
function platformOfVariant(item) {
  const width = Number(item.settings?.width) || 0
  const height = Number(item.settings?.height) || 0
  if (height > width) return 'xiaohongshu'
  if ((item.language ?? 'zh') === 'en') return 'youtube'
  return 'bilibili'
}

/** 老的或无字段的 state 补齐结构，读一次就够。 */
export function migrateState(raw) {
  const state = raw && typeof raw === 'object' ? raw : emptyState()
  if (typeof state.version !== 'number') state.version = 1
  const before = state.settings && typeof state.settings === 'object' ? { ...state.settings } : {}
  state.settings = { ...DEFAULT_SETTINGS, ...before }
  // 旧版把平台通道单独存成两个字段，现在统一到 imageEndpoint/imageModel
  if (before.imageProvider === 'platform') {
    if (before.platformImageEndpoint) state.settings.imageEndpoint = before.platformImageEndpoint
    if (before.platformImageModel) state.settings.imageModel = before.platformImageModel
  }
  // 旧版还有「本机 /generate」这一档；本机服务同样提供 OpenAI 兼容接口，一并归到统一协议
  if (before.imageProvider === 'local') {
    const base = String(before.imageEndpoint || 'http://127.0.0.1:30021').replace(/\/+$/, '')
    state.settings.imageEndpoint = /\/v1$/.test(base) ? base : `${base}/v1`
    if (!state.settings.imageModel) state.settings.imageModel = 'qwen-image-2.1-turbo'
  }
  delete state.settings.imageProvider
  delete state.settings.platformImageEndpoint
  delete state.settings.platformImageModel
  state.items = Array.isArray(state.items) ? state.items : []
  state.series = (Array.isArray(state.series) ? state.series : [])
    .map(normalizeSeriesRow)
    .filter(Boolean)
  // 题目层：老状态没有这一层，补空数组；指向不存在题目的系列放回「未归组」
  state.groups = (Array.isArray(state.groups) ? state.groups : [])
    .map(normalizeGroupRow)
    .filter(Boolean)
  const groupIds = new Set(state.groups.map(row => row.id))
  state.series.forEach(row => {
    if (row.groupId && !groupIds.has(row.groupId)) row.groupId = ''
  })
  // 选题池：跨项目的灵感清单，老状态里没有就补一个空数组
  // 项目语言：影响写稿、配音指令与字幕口径；老项目一律按中文
  state.items.forEach(item => {
    item.language = item.language === 'en' ? 'en' : 'zh'
  })
  // 故事层：一支片 = 一个题 + 它的各平台版本。母版是中文 16:9 的原片。
  state.stories = (Array.isArray(state.stories) ? state.stories : [])
    .map(normalizeStoryRow)
    .filter(Boolean)
  migrateStories(state)
  state.ideas = Array.isArray(state.ideas) ? state.ideas : []
  // era / field / hook 三件套是矩阵视图的分组依据，老条目可能没有，补空串
  state.ideas.forEach(row => {
    row.region = typeof row.region === 'string' ? row.region : ''
    row.era = typeof row.era === 'string' ? row.era : ''
    row.field = typeof row.field === 'string' ? row.field : ''
    row.hook = typeof row.hook === 'string' ? row.hook : ''
    row.source = typeof row.source === 'string' ? row.source : ''
  })
  // 系列分集序号：已有合法序号保留；缺失时按当前顺序补。这里不要求 seriesId
  // 必须能在 series 里找到，兼容旧数据先有项目归属、后补系列主体的中间态。
  const usedEpisodes = new Map()
  const pendingEpisodes = []
  for (const item of state.items) {
    const seriesId = typeof item.seriesId === 'string' ? item.seriesId.trim() : ''
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(seriesId)) {
      delete item.seriesId
      delete item.episodeNo
      continue
    }
    item.seriesId = seriesId
    const used = usedEpisodes.get(seriesId) ?? new Set()
    const requested = Math.round(Number(item.episodeNo) || 0)
    if (requested > 0 && !used.has(requested)) {
      item.episodeNo = requested
      used.add(requested)
      usedEpisodes.set(seriesId, used)
    } else {
      pendingEpisodes.push({ item, seriesId })
    }
  }
  // 两遍走：先保住所有显式编号，再给缺号/撞号的分集补最小空洞。
  for (const { item, seriesId } of pendingEpisodes) {
    const used = usedEpisodes.get(seriesId) ?? new Set()
    let episodeNo = 1
    while (used.has(episodeNo)) episodeNo += 1
    item.episodeNo = episodeNo
    used.add(episodeNo)
    usedEpisodes.set(seriesId, used)
  }
  for (const item of state.items) {
    item.segments = Array.isArray(item.segments) ? item.segments : []
    item.log = Array.isArray(item.log) ? item.log : []
    item.segments.forEach((row, index) => {
      row.idx = index
      if (typeof row.id !== 'string') row.id = newId('seg')
      row.text = typeof row.text === 'string' ? row.text : ''
      row.imagePrompt = typeof row.imagePrompt === 'string' ? row.imagePrompt : ''
    })
  }
  return state
}

const LOCK_STALE_MS = 10_000
const LOCK_TIMEOUT_MS = 15_000
/** 心跳必须远小于 stale：持锁期间持续续期，TTL 只用来发现真正死掉的进程。 */
const LOCK_HEARTBEAT_MS = Math.max(500, Math.floor(LOCK_STALE_MS / 3))
const LOCK_HOST = hostname()

/** 锁文件里记录 token：释放和写入前都校验，防止接管后旧进程继续写/删新锁。 */
async function readLockToken(lockFile) {
  try {
    const parsed = JSON.parse(await readFile(lockFile, 'utf8'))
    return typeof parsed?.token === 'string' ? parsed.token : ''
  } catch {
    return ''
  }
}

/** 本次写入是否还持有锁；token 变了说明锁已被别的进程接管。 */
async function assertFileLock(lock) {
  if (!lock?.token) return
  if (await readLockToken(lock.file) !== lock.token) {
    throw Object.assign(new Error('写入锁已被另一个进程接管，请重试'), { status: 503 })
  }
}

/** 持锁期间定期刷新 mtime，避免长 mutate 被当成陈旧锁接管。 */
function startLockHeartbeat(lock) {
  const timer = setInterval(() => {
    utimes(lock.file, new Date(), new Date()).catch(() => {})
  }, LOCK_HEARTBEAT_MS)
  timer.unref?.()
  lock.timer = timer
}

/**
 * 跨进程写锁。O_EXCL 建锁；陈旧锁用 rename 抢走再删，避免两个进程同时 rm + open 都拿到锁。
 * 超时留得比 stale 阈值长，进程崩了最多等一轮接管，不会第一个请求就 503。
 */
async function acquireFileLock(lockFile, label) {
  await mkdir(dirname(lockFile), { recursive: true })
  const started = Date.now()
  for (;;) {
    try {
      const handle = await open(lockFile, 'wx')
      const token = randomUUID()
      try {
        await handle.writeFile(JSON.stringify({ pid: process.pid, host: LOCK_HOST, token }))
      } finally {
        await handle.close()
      }
      const lock = { file: lockFile, token }
      startLockHeartbeat(lock)
      return lock
    } catch (err) {
      if (err.code !== 'EEXIST') throw err
      const info = await stat(lockFile).catch(() => null)
      if (info && Date.now() - info.mtimeMs > LOCK_STALE_MS) {
        const stale = lockFile + '.stale-' + process.pid + '-' + Math.random().toString(36).slice(2)
        try {
          await rename(lockFile, stale)
          await rm(stale, { force: true })
        } catch {}
        continue
      }
      if (Date.now() - started > LOCK_TIMEOUT_MS) {
        throw Object.assign(new Error(label + ' 正被另一个进程写入，请稍后重试'), { status: 503 })
      }
      await new Promise(resolve => setTimeout(resolve, 15 + Math.random() * 25))
    }
  }
}

/** 只删自己那把锁：token 对不上就说明已被接管，绝不能误删新持有者的锁。 */
async function releaseFileLock(lock) {
  if (!lock?.file) return
  if (lock.timer) clearInterval(lock.timer)
  if (lock.token && await readLockToken(lock.file) !== lock.token) return
  await rm(lock.file, { force: true }).catch(() => {})
}

export class Store {
  constructor(root = join(dshHome(), 'sound-picture-desk')) {
    this.root = root
    this.file = join(root, 'state.json')
    this.secretsFile = join(root, 'secrets.json')
    this.projectsDir = join(root, 'projects')
    this.state = null
    this.mtimeMs = 0
    /** 读到的文件版本（mtime+size），写回前用来判断有没有被别人改过。 */
    this.stamp = null
    this.queue = Promise.resolve()
    /** publish.json 的写入队列，和 state.json 分开排队。 */
    this.publishQueue = Promise.resolve()
    /** secrets.json 的写入队列；密钥和状态分开，但同样需要跨进程锁。 */
    this.secretsQueue = Promise.resolve()
  }

  async refresh(force = false) {
    await mkdir(this.projectsDir, { recursive: true })
    let info = null
    try {
      info = await stat(this.file)
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
    // 文件没变就直接用内存里的，省掉一次解析；持锁写入时必须强制重读
    if (!force && this.state && info?.mtimeMs === this.mtimeMs) return this.state
    if (!info) {
      this.state = emptyState()
      this.mtimeMs = 0
      this.stamp = null
      return this.state
    }
    const raw = await readFile(this.file, 'utf8')
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw new Error('state.json 不是有效的 JSON，已停止写入以免覆盖')
    }
    this.state = migrateState(parsed)
    this.mtimeMs = info.mtimeMs
    this.stamp = `${info.mtimeMs}:${info.size}`
    return this.state
  }

  async read() {
    return this.refresh()
  }

  /** 状态文件写锁；与 publish.json 共用同一个原子接管实现。 */
  async acquireLock() {
    return acquireFileLock(`${this.file}.lock`, 'state.json')
  }

  async releaseLock(lock) {
    await releaseFileLock(lock)
  }

  /** 写回 state.json。调用方必须已经持有写锁（mutate 会保证）。 */
  async write(state) {
    await mkdir(this.projectsDir, { recursive: true })
    const tmp = `${this.file}.${process.pid}.tmp`
    await writeFile(tmp, JSON.stringify(state, null, 2))
    await rename(tmp, this.file)
    const info = await stat(this.file)
    this.state = state
    this.mtimeMs = info.mtimeMs
    this.stamp = `${info.mtimeMs}:${info.size}`
    return state
  }

  /**
   * 读-改-写串行化。mutator 直接改 draft，返回值会连同最新 state 一起返回。
   * 持跨进程锁后强制重读再写，两个 Host 同时改也不会丢更新。
   */
  async mutate(mutator) {
    const run = async () => {
      const lock = await this.acquireLock()
      try {
        // 持锁后强制重读，避免拿同毫秒内的旧缓存覆盖别人的写入
        const state = await this.refresh(true)
        const draft = structuredClone(state)
        const result = await mutator(draft)
        // mutator 可能跑了很久；写回前确认锁没被接管，否则本次基于旧 state 的写入会覆盖别人
        await assertFileLock(lock)
        await this.write(draft)
        return { result, state: draft }
      } finally {
        await this.releaseLock(lock)
      }
    }
    const next = this.queue.then(run, run)
    // 队列本身不能因为一次失败就断掉
    this.queue = next.then(() => undefined, () => undefined)
    return next
  }

  // ---------------------------------------------------------------- 发布数据
  publishFile(itemId) {
    return join(this.itemDir(itemId), 'publish.json')
  }

  /** 读发布数据；没有文件就返回完整空结构，老项目不用迁移。 */
  async readPublish(itemId) {
    let raw
    try {
      raw = await readFile(this.publishFile(itemId), 'utf8')
    } catch (err) {
      if (err.code === 'ENOENT') return normalizePublish(null)
      throw err
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw Object.assign(new Error('publish.json 不是有效的 JSON，已停止写入以免覆盖'), { status: 500 })
    }
    return normalizePublish(parsed)
  }

  /** 读-改-写 publish.json；锁和 state.json 同纪律，防止桌面端/Web 端双 Host 覆盖。 */
  async mutatePublish(itemId, mutator) {
    const run = async () => {
      await mkdir(this.itemDir(itemId), { recursive: true })
      const file = this.publishFile(itemId)
      const lockFile = file + '.lock'
      const lock = await acquireFileLock(lockFile, 'publish.json')
      try {
        const current = await this.readPublish(itemId)
        const draft = structuredClone(current)
        const result = await mutator(draft)
        draft.schemaVersion = 1
        draft.updatedAt = new Date().toISOString()
        const normalized = normalizePublish(draft)
        await assertFileLock(lock)
        const tmp = file + '.' + process.pid + '.tmp'
        await writeFile(tmp, JSON.stringify(normalized, null, 2))
        await rename(tmp, file)
        return { result, publish: normalized }
      } finally {
        await releaseFileLock(lock)
      }
    }
    const next = this.publishQueue.then(run, run)
    this.publishQueue = next.then(() => undefined, () => undefined)
    return next
  }

  itemDir(itemId) {
    // 项目 id 由 newId('bk') 生成；只放行安全字符，避免 `../` 把目录建到 projects 之外
    const id = String(itemId ?? '')
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      throw Object.assign(new Error('项目 id 无效'), { status: 400 })
    }
    return join(this.projectsDir, id)
  }

  async ensureItemDirs(itemId) {
    const base = this.itemDir(itemId)
    const dirs = {
      base,
      images: join(base, 'images'),
      audio: join(base, 'audio'),
      renders: join(base, 'renders'),
      work: join(base, 'work'),
      exports: join(base, 'exports'),
    }
    for (const dir of Object.values(dirs)) await mkdir(dir, { recursive: true })
    return dirs
  }

  // ---------------------------------------------------------------- secrets
  /** 密钥只落在 $DSH_HOME/sound-picture-desk/secrets.json（0600），不进 state.json。 */
  async readSecrets() {
    let raw
    try {
      raw = await readFile(this.secretsFile, 'utf8')
    } catch (err) {
      if (err?.code === 'ENOENT') return {}
      throw err
    }
    let parsed
    try {
      parsed = JSON.parse(raw)
    } catch {
      throw Object.assign(new Error('secrets.json 不是有效的 JSON，已停止写入以免覆盖'), { status: 500 })
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw Object.assign(new Error('secrets.json 结构无效，已停止写入以免覆盖'), { status: 500 })
    }
    // 早期版本把生图密钥写成 platformImageKey，读的时候统一成 imageKey
    if (!parsed.imageKey && parsed.platformImageKey) parsed.imageKey = parsed.platformImageKey
    return parsed
  }

  async writeSecrets(patch) {
    const run = async () => {
      await mkdir(this.root, { recursive: true })
      const lockFile = this.secretsFile + '.lock'
      const lock = await acquireFileLock(lockFile, 'secrets.json')
      try {
        // 持锁后重读，两个 Host 并发保存不同通道时也不会后写覆盖前写。
        const current = await this.readSecrets()
        const next = { ...current, ...patch }
        for (const key of Object.keys(next)) {
          if (next[key] === '' || next[key] === null) delete next[key]
        }
        await assertFileLock(lock)
        const tmp = `${this.secretsFile}.${process.pid}.${randomUUID()}.tmp`
        await writeFile(tmp, JSON.stringify(next, null, 2), { mode: 0o600 })
        await rename(tmp, this.secretsFile)
        await chmod(this.secretsFile, 0o600).catch(() => {})
        return next
      } finally {
        await releaseFileLock(lock)
      }
    }
    const next = this.secretsQueue.then(run, run)
    // 一次失败不能卡死后续保存
    this.secretsQueue = next.then(() => undefined, () => undefined)
    return next
  }

  /** 从 story-video-pipeline 已经配好的密钥导入一次，省得用户重填。 */
  async importLegacySecrets() {
    const current = await this.readSecrets()
    if (current.ttsKey || current.imageKey) return current
    const legacy = join(homedir(), '.story-video', 'secrets.env')
    let text
    try {
      text = await readFile(legacy, 'utf8')
    } catch {
      return current
    }
    const env = {}
    for (const line of text.split('\n')) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/.exec(line)
      if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, '')
    }
    const patch = {}
    if (env.TTS_API_KEY) patch.ttsKey = env.TTS_API_KEY
    if (env.IMAGE_API_KEY) patch.imageKey = env.IMAGE_API_KEY
    if (!Object.keys(patch).length) return current
    return this.writeSecrets(patch)
  }
}
