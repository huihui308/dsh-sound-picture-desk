// 硬件编码器探测：有显卡/NPU 就用，没有就回退 CPU（libx264）。
// 判断标准不是「ffmpeg 列出这个编码器」，而是「实际能编码出一帧」——
// 列得出来但驱动缺失/权限不足的情况很常见，跑一次才算数。
import { execFile } from 'node:child_process'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'

/** 候选编码器，按优先级排。参数按各家自己的口径给，不能混用。 */
const CANDIDATES = [
  {
    id: 'h264_videotoolbox',
    label: 'Apple VideoToolbox（Mac 硬件编码）',
    // -q:v 只有 Apple Silicon + ffmpeg 4.4 以上才认；Intel Mac 上会直接报错，
    // 所以留一套按码率的参数做兜底（Intel Mac 只能这样）。
    args: ['-c:v', 'h264_videotoolbox', '-q:v', '55'],
    fallbackArgs: ['-c:v', 'h264_videotoolbox', '-b:v', '8M', '-maxrate', '10M', '-bufsize', '16M'],
    platform: 'darwin',
  },
  {
    id: 'h264_nvenc',
    label: 'NVIDIA NVENC',
    args: ['-c:v', 'h264_nvenc', '-preset', 'p6', '-cq', '19', '-b:v', '8M', '-maxrate', '12M', '-bufsize', '16M'],
    platform: 'any',
  },
  {
    id: 'h264_qsv',
    label: 'Intel Quick Sync',
    args: ['-c:v', 'h264_qsv', '-preset', 'medium', '-global_quality', '21'],
    platform: 'any',
  },
  {
    id: 'h264_amf',
    label: 'AMD AMF',
    args: ['-c:v', 'h264_amf', '-quality', 'balanced', '-qp_i', '21', '-qp_p', '21'],
    platform: 'any',
  },
]

// 扁平矢量插画最怕两件事：渐变背景的色带，和粗描边的毛边。
// crf 16 + tune animation（加大去块、保留锐利边缘）比默认 18 明显干净，
// 代价是码率从 ~2.4 Mbps 涨到 4–7 Mbps —— 对上平台的推荐上传码率。
const CPU = {
  id: 'libx264',
  label: 'CPU（x264）',
  args: ['-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-tune', 'animation'],
  platform: 'any',
  hardware: false,
}

/** 真正跑一次编码，能出帧才算可用。 */
function canUse(enc, timeoutMs = 8000) {
  return new Promise(resolve => {
    const args = [
      '-hide_banner', '-loglevel', 'error',
      // 尺寸别给太小：NVENC 对最小画面尺寸有限制，128x128 会直接初始化失败，
      // 导致「明明有显卡却探测不到」
      '-f', 'lavfi', '-i', 'color=c=black:s=1280x720:d=0.1',
      ...enc.args,
      '-frames:v', '1', '-f', 'null', '-',
    ]
    execFile(FFMPEG, args, { timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err) {
        resolve({ ok: false, reason: String(stderr || err.message).slice(0, 120) })
        return
      }
      resolve({ ok: true })
    })
  })
}

// 探测失败得到的 CPU 结果只缓存一段时间：NVENC 并发会话被占满、驱动短暂抖动都会让探测失败，
// 永久缓存会把整个进程钉死在 libx264 直到重启（中途翻车另有 markHardwareBroken 的 30 分钟 TTL）。
const NEGATIVE_TTL_MS = 10 * 60 * 1000

let cached = null
let cachedAt = 0
// 正在进行的探测。并发调用共享同一个 Promise：两个项目同时开渲染、或界面轮询撞上渲染时，
// 不会各起一轮 ffmpeg 探测，后失败的一轮也就无法把先成功的硬件结果覆盖成 CPU。
let probing = null

/** 缓存还能不能用：硬件结果和强制 CPU 长期有效，探测失败的负结果到期后重探。 */
function usableCache() {
  if (!cached) return null
  if (cached.hardware || cached.forced) return cached
  if (Date.now() - cachedAt < NEGATIVE_TTL_MS) return cached
  return null
}

/** 按优先级真跑一轮探测，全都不成立就回退 CPU。 */
async function probeHardware() {
  const platform = process.platform
  for (const enc of CANDIDATES) {
    if (enc.platform !== 'any' && enc.platform !== platform) continue
    const result = await canUse(enc)
    if (result.ok) return { ...enc, hardware: true, forced: false }
    // 首套参数不成立时试兜底参数（Intel Mac 的 VideoToolbox 不支持 -q:v）
    if (enc.fallbackArgs) {
      const retry = await canUse({ ...enc, args: enc.fallbackArgs })
      if (retry.ok) return { ...enc, args: enc.fallbackArgs, hardware: true, forced: false }
    }
  }
  return { ...CPU, hardware: false, forced: false }
}

/** 探测一轮并写缓存。写缓存放在探测内部，避免「finally 清空 probing」之后又起一轮的空隙。 */
async function probeEncoder() {
  const forced = String(process.env.PICTURE_DESK_ENCODER || process.env.STORY_DESK_ENCODER || '').toLowerCase()
  const result = forced === 'cpu' || forced === 'libx264'
    ? { ...CPU, hardware: false, forced: true }
    : await probeHardware()
  cached = result
  cachedAt = Date.now()
  return result
}

/**
 * 返回本机首选的编码器。探测结果缓存在进程内存里：硬件结果长期有效，
 * 探测失败的负结果 10 分钟后重探（一次瞬时故障不该把进程钉死在 CPU）。
 * 想强制 CPU 就设 PICTURE_DESK_ENCODER=cpu（旧名 STORY_DESK_ENCODER 仍认）。
 */
export async function resolveEncoder() {
  const hit = usableCache()
  if (hit) return hit
  if (!probing) {
    // finally 必须清空 probing：万一探测意外抛错，后续调用还能重试，而不是复用一个 rejected Promise
    probing = probeEncoder().finally(() => { probing = null })
  }
  return probing
}

/** 给界面看的：本机用什么编码，探测过了没有，以及硬件是不是刚翻过车。 */
export async function encoderInfo() {
  const enc = await resolveEncoder()
  return {
    id: enc.id,
    label: enc.label,
    hardware: Boolean(enc.hardware),
    forced: Boolean(enc.forced),
    ...hardwareBrokenInfo(),
  }
}

/** 编码参数片段；硬件编码统一给它自己的参数，CPU 走 x264。 */
export async function encoderArgs() {
  const enc = await resolveEncoder()
  return enc.args
}

/**
 * 硬件编码器能同时开几路。
 * 消费级 GeForce 对并发的 NVENC 会话数有硬限制（驱动层面），
 * 开太多路会出现 OpenEncodeSessionEx failed / No capable devices found，
 * 所以并行数要夹在这个值以内。
 */
export function maxParallelSessions() {
  const enc = cached
  if (!enc?.hardware) return Number.POSITIVE_INFINITY
  if (enc.id === 'h264_nvenc') return 6
  if (enc.id === 'h264_videotoolbox') return 4 // media engine 数量有限
  if (enc.id === 'h264_qsv') return 4
  return 6
}

/**
 * 硬件编码中途翻车时把这一轮降级到 CPU，避免整条片子失败。
 * 记录带时间戳而不是永久布尔：驱动升级 / 设备恢复后不必重启进程，
 * TTL 到期自动允许再试硬件（30 分钟足够覆盖一条片子的重试窗口）。
 */
const HARDWARE_BROKEN_TTL_MS = 30 * 60 * 1000
let hardwareBrokenAt = 0
let hardwareBrokenReason = null

/** 故障还在有效期内才返回 true；过期视为可以重新尝试硬件。 */
export function isHardwareBroken() {
  return hardwareBrokenAt > 0 && Date.now() - hardwareBrokenAt < HARDWARE_BROKEN_TTL_MS
}

/** 硬件故障状态，供 encoderInfo 暴露给界面；没坏或已过期时字段为 null。 */
function hardwareBrokenInfo() {
  const broken = isHardwareBroken()
  return {
    broken,
    brokenReason: broken ? hardwareBrokenReason : null,
    brokenAt: broken ? new Date(hardwareBrokenAt).toISOString() : null,
  }
}

export function markHardwareBroken(reason) {
  // 有效期内只告警一次，避免每个镜头都刷一行日志；TTL 过期后再翻车会重新计时并告警
  if (isHardwareBroken()) return
  hardwareBrokenAt = Date.now()
  hardwareBrokenReason = String(reason ?? '').slice(0, 160) || null
  console.warn(`[sound-picture-desk] 硬件编码不可用，改用 CPU（${HARDWARE_BROKEN_TTL_MS / 60000} 分钟内不再尝试硬件）：${hardwareBrokenReason ?? '未知原因'}`)
}

/** 手动清掉故障 latch：换了驱动/硬件后不必等 TTL，也方便测试。 */
export function resetHardwareBroken() {
  hardwareBrokenAt = 0
  hardwareBrokenReason = null
}

/** 当前该用的编码参数：故障有效期内走 CPU。 */
export function activeEncoderArgs() {
  if (isHardwareBroken()) return CPU.args
  return (cached ?? CPU).args
}

/** 已经探测过的结果，同步取用（渲染循环里避免重复 await 探测）。 */
export function encoderArgsSync() {
  if (isHardwareBroken()) return CPU.args
  return (cached ?? CPU).args
}

/** CPU 兜底参数，硬件编码报错时重试用。 */
export const CPU_ENCODER_ARGS = CPU.args

/** 判断错误是不是「硬件编码这条路走不通」，值得换 CPU 重试。 */
export function isHardwareEncoderFailure(message) {
  const text = String(message || '')
  return /OpenEncodeSessionEx|No capable devices|nvenc|videotoolbox|qsv|amf|Cannot load|device.*not found|incompatible client key/i.test(text)
}

export function encoderIdSync() {
  return (cached ?? CPU).id
}
