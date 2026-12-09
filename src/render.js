// 装配：每段「静图 + 旁白」拼成一个镜头，再按顺序接成整片。
// 只用 ffmpeg/ffprobe，全部走 execFile（不经 shell），路径里的空格和引号不会出事。
import { execFile } from 'node:child_process'

import { CPU_ENCODER_ARGS, encoderArgsSync, encoderIdSync, isHardwareBroken, isHardwareEncoderFailure, markHardwareBroken, resolveEncoder } from './encoders.js'
import { splitSentences } from './sentences.js'
import { mkdir, rm, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
const FFPROBE = process.env.PICTURE_DESK_FFPROBE || process.env.STORY_DESK_FFPROBE || 'ffprobe'
/** 片头渲染器固定版本，避免每次合成都去 npm 拉 latest（版本漂移 + 离线失败）。 */
const HYPERFRAMES = process.env.PICTURE_DESK_HYPERFRAMES || process.env.STORY_DESK_HYPERFRAMES || 'hyperframes@0.9.70'

function run(bin, args, { timeout = 30 * 60 * 1000, signal } = {}) {
  return new Promise((resolve, reject) => {
    const child = execFile(bin, args, { timeout, maxBuffer: 8 * 1024 * 1024, signal }, (err, stdout, stderr) => {
      if (err) {
        const tail = String(stderr || '').trim().split('\n').slice(-4).join(' | ')
        reject(new Error(`${bin} 失败：${tail || err.message}`))
        return
      }
      resolve({ stdout, stderr })
    })
    child.on('error', reject)
  })
}

/** 读音频/视频时长（秒）。取不到返回 0，由调用方决定是否当失败处理。 */
export async function probeDuration(file) {
  try {
    const { stdout } = await run(FFPROBE, [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      file,
    ], { timeout: 30_000 })
    const value = Number.parseFloat(String(stdout).trim())
    return Number.isFinite(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

/**
 * 读视频流时长（秒）。xfade 的 offset 按它算：format duration 只到毫秒，
 * 四舍五入后 offset + fade 会略微超出镜头末帧，xfade 就多吐一帧，音画从此差开。
 */
async function probeStreamDuration(file) {
  try {
    const { stdout } = await run(FFPROBE, [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      file,
    ], { timeout: 30_000 })
    const value = Number.parseFloat(String(stdout).trim())
    if (Number.isFinite(value) && value > 0) return value
  } catch {
    // 读不到流时长就退回容器时长
  }
  return probeDuration(file)
}

/**
 * 读一段音频里的静音区间。一句一镜靠它把图片切换点放到停顿处，而不是按字数硬切。
 * 解析失败返回空数组：调用方会退回按字数分配，不会让整片失败。
 */
export async function probePauses(file, { noise = '-35dB', min = 0.12 } = {}) {
  try {
    const { stderr } = await run(FFMPEG, [
      '-hide_banner', '-nostats', '-i', file,
      '-af', `silencedetect=noise=${noise}:d=${min}`,
      '-f', 'null', '-',
    ], { timeout: 60_000 })
    const rows = []
    let start = null
    for (const line of String(stderr).split('\n')) {
      const begin = /silence_start: ([\d.]+)/.exec(line)
      if (begin) start = Number(begin[1])
      const end = /silence_end: ([\d.]+)/.exec(line)
      if (end && start !== null) {
        rows.push({ start, end: Number(end[1]) })
        start = null
      }
    }
    if (start !== null) {
      const total = await probeDuration(file)
      if (total > start) rows.push({ start, end: total })
    }
    return rows
  } catch {
    return []
  }
}


function even(value) {
  const n = Math.round(value)
  return n % 2 === 0 ? n : n + 1
}

/**
 * 一个镜头：图片铺满画幅 + 旁白音频，时长以音频为准。
 * kenBurns 打开时做极缓慢推近，让静图不死板。
 */
/**
 * 片头标题卡的 HTML。抽成纯函数便于测试。
 * 动画全部用 CSS keyframes，不要引用任何外网脚本：渲染时若外网不通，
 * 脚本加载失败会让 HyperFrames 判整条片头失败，用户只看到「片头跳过」。
 */
export function buildIntroHtml({ title, subtitle, width, height, seconds = 3 }) {
  const w = even(width)
  const h = even(height)
  const safeTitle = escapeHtml(title || '')
  const safeSub = escapeHtml(subtitle || '')
  return `<!doctype html>
<html lang="zh"><head><meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;background:#0a0e14;width:${w}px;height:${h}px;overflow:hidden}
  #stage{width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;
    background:radial-gradient(circle at 50% 42%, #1b2430 0%, #0a0e14 68%);font-family:"Noto Serif CJK SC",serif}
  #card{width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center}
  h1{color:#e9d6a9;font-size:${Math.round(w * 0.096)}px;line-height:1.16;margin:0;letter-spacing:${Math.round(w * 0.012)}px;
    text-shadow:0 0 34px rgba(233,214,169,.28);opacity:0;
    animation:t-in 1.1s ease-out .15s forwards}
  .rule{width:0;height:2px;background:linear-gradient(90deg,transparent,#c9a961,transparent);margin:${Math.round(h * 0.03)}px 0;
    animation:r-in 1s ease-in-out .5s forwards}
  p{color:#8b97a5;font-size:${Math.round(w * 0.023)}px;line-height:1.7;margin:0;padding:0 ${Math.round(w * 0.12)}px;letter-spacing:${Math.round(w * 0.004)}px;opacity:0;
    animation:s-in .9s ease .8s forwards}
  @keyframes t-in{to{opacity:1;transform:translateY(-6px)}}
  @keyframes r-in{to{width:${Math.round(w * 0.52)}px}}
  @keyframes s-in{to{opacity:1}}
  /* HyperFrames 按最长动画决定片长；补一条不可见的动画撑到目标秒数，
     否则渲染出来的片子只到标题动画结束（约 1.7 秒） */
  #pad{position:absolute;inset:0;pointer-events:none;animation:pad ${seconds}s linear forwards}
  @keyframes pad{from{opacity:.001}to{opacity:.001}}
</style></head>
<body>
<div id="stage" data-composition-id="intro" data-start="0" data-width="${w}" data-height="${h}">
  <div id="pad"></div>
  <div id="card" class="clip" data-start="0" data-duration="${seconds}" data-track-index="0">
    <h1 id="t">${safeTitle}</h1>
    <div id="r" class="rule"></div>
    <p id="s">${safeSub}</p>
  </div>
</div>
</body></html>`
}

/**
 * 片头标题卡：交给 HyperFrames 用 HTML 渲染。
 * 它依赖 npx 拉包，装不上就抛错，由调用方降级成「不做片头」。
 */
export async function renderIntroCard({ title, subtitle, workDir, output, width, height, seconds = 3, signal }) {
  const html = buildIntroHtml({ title, subtitle, width, height, seconds })
  return renderCardVideo({ html, workDir, name: 'intro', output, width, height, signal })
}

/**
 * 片尾卡：一部片子讲完，落一张「订阅 + 下一集」的卡片。
 * 和片头共用 HyperFrames 那条渲染路径，只是文案、配色轻重不同。
 */
export function buildEndCardHtml({ title, eyebrow = '', subtitle = '', note = '', width = 1920, height = 1080, seconds = 4 }) {
  const w = even(width)
  const h = even(height)
  const safeTitle = escapeHtml(title || '')
  const safeEyebrow = escapeHtml(eyebrow || '')
  const safeSub = escapeHtml(subtitle || '')
  const safeNote = escapeHtml(note || '')
  // 片尾标题常比片头长（「阿里巴巴 1999-2026」这种），按字数收字号，
  // 宁可小一号也别让它换行到画外
  const chars = [...String(title || '')].length
  const titleSize = Math.round(w * (chars > 16 ? 0.05 : chars > 10 ? 0.066 : 0.086))
  return `<!doctype html>
<html lang="zh"><head><meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;background:#0a0e14;width:${w}px;height:${h}px;overflow:hidden}
  #stage{width:${w}px;height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:center;
    background:radial-gradient(circle at 50% 46%, #171e29 0%, #0a0e14 72%);font-family:"Noto Serif CJK SC",serif}
  #card{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(h * 0.02)}px}
  .eyebrow{color:#7f8fa4;font-size:${Math.round(w * 0.014)}px;letter-spacing:${/\p{Script=Han}/u.test(String(eyebrow || '')) ? Math.round(w * 0.003) : Math.round(w * 0.007)}px;text-transform:uppercase;
    opacity:0;animation:e-in .8s ease .1s forwards}
  h1{color:#e9d6a9;font-size:${titleSize}px;line-height:1.22;margin:0;max-width:${Math.round(w * 0.84)}px;text-align:center;
    letter-spacing:${Math.round(w * 0.002)}px;opacity:0;animation:t-in .9s ease-out .35s forwards}
  .rule{width:0;height:2px;background:linear-gradient(90deg,transparent,#c9a961,transparent);
    animation:r-in .9s ease-in-out .7s forwards}
  p{color:#b7c4d4;font-size:${Math.round(w * 0.019)}px;line-height:1.6;margin:0;max-width:${Math.round(w * 0.72)}px;text-align:center;
    letter-spacing:${Math.round(w * 0.003)}px;opacity:0;animation:s-in .8s ease .9s forwards}
  .note{color:#66788f;font-size:${Math.round(w * 0.013)}px;letter-spacing:${Math.round(w * 0.004)}px;opacity:0;
    animation:s-in .8s ease 1.15s forwards}
  @keyframes e-in{to{opacity:1}}
  @keyframes t-in{to{opacity:1;transform:translateY(-4px)}}
  @keyframes r-in{to{width:${Math.round(w * 0.24)}px}}
  @keyframes s-in{to{opacity:1}}
  /* 和片头一样：靠不可见动画把片长撑到目标秒数 */
  #pad{position:absolute;inset:0;pointer-events:none;animation:pad ${seconds}s linear forwards}
  @keyframes pad{from{opacity:.001}to{opacity:.001}}
</style></head>
<body>
<div id="stage" data-composition-id="endcard" data-start="0" data-width="${w}" data-height="${h}">
  <div id="pad"></div>
  <div id="card" class="clip" data-start="0" data-duration="${seconds}" data-track-index="0">
    ${safeEyebrow ? `<div class="eyebrow">${safeEyebrow}</div>` : ''}
    <h1>${safeTitle}</h1>
    <div class="rule"></div>
    ${safeSub ? `<p>${safeSub}</p>` : ''}
    ${safeNote ? `<div class="note">${safeNote}</div>` : ''}
  </div>
</div>
</body></html>`
}

/**
 * 片尾卡的视频文件。失败由调用方降级成「不做片尾」，不阻断成片。
 */
export async function renderEndCard({ title, eyebrow, subtitle, note, workDir, output, width, height, seconds = 4, signal }) {
  const html = buildEndCardHtml({ title, eyebrow, subtitle, note, width, height, seconds })
  return renderCardVideo({ html, workDir, name: 'endcard', output, width, height, signal })
}

/**
 * 卡片类画面（片头、片尾）共用的一条路：HTML → HyperFrames → 补静音轨、统一编码参数。
 * 抽出来是因为两边的参数必须完全一致，复制一遍迟早改漏一边，拼不上。
 */
async function renderCardVideo({ html, workDir, name, output, width, height, signal }) {
  const w = even(width)
  const h = even(height)
  const projectDir = join(workDir, name)
  const compDir = join(projectDir, 'compositions')
  await mkdir(compDir, { recursive: true })
  await writeFile(join(compDir, `${name}.html`), html, 'utf8')
  const raw = join(workDir, `${name}-raw.mp4`)
  try {
    await new Promise((resolve, reject) => {
      execFile('npx', ['--yes', '--prefer-offline', HYPERFRAMES, 'render',
        // 尺寸由 composition 的 data-width/height 决定，--resolution 只吃预设名，不要传
        '--composition', `compositions/${name}.html`, '--output', raw],
        // signal 必须传给 npx：用户点停止时不能让它继续在后台渲染
        { timeout: 240_000, cwd: projectDir, maxBuffer: 16 * 1024 * 1024, signal },
        err => (err ? reject(new Error(`HyperFrames 渲染失败：${String(err.message).slice(0, 200)}`)) : resolve()))
    })
    // 统一编码参数，才能和主片直接拼接
    // 卡片本身没有音轨，补一条静音，才能和主片无缝拼接
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
      '-i', raw,
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-vf', `scale=${w}:${h},format=yuv420p`, '-r', '30',
      '-shortest', ...encoderArgsSync(),
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-movflags', '+faststart', output], { signal })
  } finally {
    // 成功失败都清理中间文件，别把 xxx-raw.mp4 留在 work 目录里
    await rm(raw, { force: true }).catch(() => {})
  }
  return output
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

/**
 * 调色滤镜。全部用 eq 的分通道 gamma 做色温，不用 colorbalance/lutrgb——
 * 那两个在 RGB 域逐像素转来转去，1080p 下比 eq 慢十倍（实测 48 秒素材：160 秒 vs 16 秒）。
 */
const GRADES = {
  none: null,
  warm: 'eq=gamma_r=1.06:gamma_g=1.01:gamma_b=0.94:saturation=1.05',
  cool: 'eq=gamma_r=0.94:gamma_g=1.0:gamma_b=1.06:saturation=0.98',
  film: 'eq=contrast=1.08:saturation=.9:gamma_r=1.03:gamma_b=1.02,vignette=PI/5',
}

// ------------------------------------------------------------------ 运镜
//
// 静图最怕「每一镜都从同一点慢慢推近」：看三条就腻。这里把运镜拆成
// 推近/拉远/横移/上摇/下摇，再给一个 auto 让镜头之间轮换——同一张图
// 换成横移，观感就从「PPT 翻页」变成「有人掌着机慢慢摇」。

/** 运镜预设。auto 不是一种运动，是按镜头序号轮转；其余按镜头运动方向命名。 */
export const MOTION_MODES = ['auto', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'tilt-up', 'tilt-down', 'none']

/**
 * auto 的轮换队列：推近占一半（纪录片最常见的运镜），横移次之，拉远与上摇各一次。
 * 队列按「相邻两个不相同」排过：连着两镜做同一种运动，观众会觉得没换镜头。
 */
const AUTO_POOL = [
  'zoom-in', 'pan-right', 'zoom-in', 'pan-left', 'zoom-in', 'tilt-up',
  'zoom-out', 'zoom-in', 'pan-left', 'tilt-down', 'zoom-in', 'pan-right',
]

/** 横移/上摇固定放大倍数：倍数决定一镜能平移多少（输出宽度的 1-1/zoom）。 */
const PAN_ZOOM = { 'pan-left': 1.18, 'pan-right': 1.18, 'tilt-up': 1.16, 'tilt-down': 1.16 }

/**
 * 把 auto 落成具体运镜。同一个 seed 永远得到同一种运镜，
 * 所以重渲、续渲、换机器重跑不会把已经看过的镜头换成另一套运动。
 */
export function pickMotion(mode, seed = 0) {
  const raw = mode == null || mode === '' ? 'auto' : String(mode)
  if (raw !== 'auto') return MOTION_MODES.includes(raw) ? raw : 'zoom-in'
  // 按序号取队列：相邻镜头一定换运镜，整片也不会退化成「每镜都推近」
  const n = Math.abs(Math.trunc(Number(seed) || 0))
  return AUTO_POOL[n % AUTO_POOL.length]
}

/**
 * 横移/上摇的 zoompan 参数；不是这两种运镜时返回 null，调用方走原来的推拉。
 * 匀速走完整段会「起停一顿」，所以用 cos 缓入缓出；固定倍数、只动取景框，
 * 一镜只做一种运动——推和摇叠在一起反而像素材硬套模板。
 */
export function panZoompan(mode, count) {
  const zoom = PAN_ZOOM[mode]
  if (!zoom) return null
  const span = Math.max(1, Math.round(Number(count) || 2) - 1)
  const ease = `(1-cos(PI*on/${span}))/2`
  const horizontal = mode === 'pan-left' || mode === 'pan-right'
  // 横向用 iw、纵向用 ih 的余量；另一端固定在画面中线，不让取景框跑出图外
  const maxSpan = horizontal ? '(iw-iw/zoom)' : '(ih-ih/zoom)'
  const travel = `${maxSpan}*${ease}`
  // pan-right = 镜头向右移（画面内容相对左移）；tilt-down = 镜头向下移
  const offset = (mode === 'pan-right' || mode === 'tilt-down') ? travel : `${maxSpan}-${travel}`
  const x = horizontal ? offset : 'iw/2-(iw/zoom/2)'
  const y = horizontal ? 'ih/2-(ih/zoom/2)' : offset
  return `z='${zoom.toFixed(3)}':x='${x}':y='${y}'`
}

/**
 * 全局 latch 让这版实际走 CPU，但缓存编码器仍是硬件：必须记账，
 * 否则 TTL 过期后拼接会误用 -c copy，成片混入两种编码流。
 */
function noteGlobalCpuFallback(onHardwareFallback) {
  if (!isHardwareBroken() || encoderIdSync() === 'libx264') return
  try {
    onHardwareFallback?.()
  } catch {}
}

export async function renderShot({ image, audio, output, seconds, width, height, kenBurns, motion, motionSeed = 0, grade, signal, onHardwareFallback }) {
  await resolveEncoder()
  const w = even(width)
  const h = even(height)
  const duration = segmentSpan(seconds)
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-i', image, '-i', audio]
  // 运镜方向：默认推近；zoom-out 从 1.10 退回 1.0；none 完全静止
  // motion=auto 时按 seed 落成具体运镜；没传 seed 的旧调用一律从第 0 镜算起
  const mode = pickMotion(motion || (kenBurns === false ? 'none' : 'zoom-in'), motionSeed)
  const gradeFilter = GRADES[grade] ?? null

  if (mode === 'none') {
    const vf = [
      `scale=${w}:${h}:force_original_aspect_ratio=increase`,
      `crop=${w}:${h}`,
      gradeFilter,
      'format=yuv420p',
    ].filter(Boolean).join(',')
    args.push('-vf', vf)
  } else {
    // 先放大到 2 倍再 zoompan，避免推近时出现像素抖动
    const frames = Math.max(2, Math.round(duration * 30))
    // 两个方向都用增量式：靠 on 逐帧算会让 zoompan 每帧重算，慢十几倍
    const z = mode === 'zoom-out'
      ? `'if(eq(on,0),1.10,max(zoom-0.00022,1.001))'`
      : `'min(zoom+0.00022,1.10)'`
    // 横移/上摇是固定倍数只动取景框；推拉才用上面那两条增量表达式
    const move = panZoompan(mode, frames) || `z=${z}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
    const vf = [
      `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase`,
      `crop=${w * 2}:${h * 2}`,
      `zoompan=${move}:d=${frames}:s=${w}x${h}:fps=30`,
      gradeFilter,
      'format=yuv420p',
    ].filter(Boolean).join(',')
    args.push('-vf', vf)
  }

  // 镜头视频 = 音频 + SEGMENT_TAIL，音轨本身只有旁白那么长。不补齐的话：
  // 硬切拼接走 -c copy，音轨首尾相接而画面切点在 +0.2667s，旁白会逐段提前 0.25s/段，
  // 23 段累计 5 秒多。这里按镜头真实时长补齐/截断，和 concatWithFade 的 padAudio 同口径。
  const padAudio = `apad=whole_dur=${duration.toFixed(6)},atrim=duration=${duration.toFixed(6)}`

  args.push(
    ...encoderArgsSync(),
    // -t 用和 segmentSpan/layoutCues 同一个量化值；多留 6 位小数，别把整帧量化又舍成半帧
    '-r', '30', '-t', duration.toFixed(6),
    // -af 只作用于音频轨，视频轨不受影响
    '-af', padAudio,
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
    '-movflags', '+faststart',
    output,
  )
  // 开始时就处于全局降级窗口（别的项目刚把硬件标记成坏）：这版也要记入混编码
  noteGlobalCpuFallback(onHardwareFallback)
  try {
    await run(FFMPEG, args, { signal })
  } catch (err) {
    // 硬件编码会话开不出来（并发超限、驱动抽风）时，这一段改用 CPU 重跑，
    // 后面的镜头也跟着走 CPU，别让整条片子因为显卡拒绝而失败。
    // 只看这条错误本身：并行渲染时几路可能同时撞上硬件失败，不能因为
    // 别的镜头已经把全局标记置上，就让在途镜头直接失败。
    if (!isHardwareEncoderFailure(err?.message)) throw err
    markHardwareBroken(err?.message)
    // 本次渲染内是否发生过硬件→CPU 降级，由调用方自己记账：不能只靠 30 分钟 TTL，
    // 长渲染跑到 TTL 过期后全局标记会变回 false，片子却真的混了两种编码。
    try {
      onHardwareFallback?.()
    } catch {
      // 回调只用来置标志，它自己出错不能影响 CPU 重跑
    }
    const cpuArgs = args.map(part => (typeof part === 'string' ? part : part))
    // 用 CPU 参数替换掉原来的编码器参数段
    const rebuilt = []
    for (let i = 0; i < cpuArgs.length; i += 1) {
      if (cpuArgs[i] === '-c:v') {
        rebuilt.push(...CPU_ENCODER_ARGS)
        i += 1
        while (i + 1 < cpuArgs.length && ['-preset', '-cq', '-global_quality', '-q:v', '-b:v', '-maxrate', '-bufsize', '-quality', '-qp_i', '-qp_p'].includes(cpuArgs[i + 1])) i += 2
        continue
      }
      rebuilt.push(cpuArgs[i])
    }
    await run(FFMPEG, rebuilt, { signal })
  }
  return output
}

/**
 * 一句一镜的单镜：只出画面，不带音轨。同段的多句先各自成片，拼好再整体套上段音频。
 * 时长按帧给，句界量化到整帧后不会和字幕差半帧。
 */
export async function renderShotClip({ image, output, frames, width, height, kenBurns, motion, motionSeed = 0, grade, signal, onHardwareFallback }) {
  await resolveEncoder()
  const w = even(width)
  const h = even(height)
  const count = Math.max(2, Math.round(Number(frames) || 2))
  // motion=auto 时按 seed 落成具体运镜；没传 seed 的旧调用一律从第 0 镜算起
  const mode = pickMotion(motion || (kenBurns === false ? 'none' : 'zoom-in'), motionSeed)
  const gradeFilter = GRADES[grade] ?? null
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-i', image]

  if (mode === 'none') {
    const vf = [
      `scale=${w}:${h}:force_original_aspect_ratio=increase`,
      `crop=${w}:${h}`,
      gradeFilter,
      'format=yuv420p',
    ].filter(Boolean).join(',')
    args.push('-vf', vf)
  } else {
    // 每镜固定推近 7%：短句 2 秒和长句 8 秒的运镜速度一致，不会短句几乎不动
    const inc = 0.07 / count
    const maxZoom = 1 + inc * count
    const z = mode === 'zoom-out'
      ? `'if(eq(on,0),${maxZoom.toFixed(4)},max(zoom-${inc.toFixed(7)},1.001))'`
      : `'min(zoom+${inc.toFixed(7)},${maxZoom.toFixed(4)})'`
    // 短句也走同一套横移/上摇：固定倍数只动取景框，2 秒的镜头也不会「摇不起来」
    const move = panZoompan(mode, count) || `z=${z}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
    const vf = [
      `scale=${w * 2}:${h * 2}:force_original_aspect_ratio=increase`,
      `crop=${w * 2}:${h * 2}`,
      `zoompan=${move}:d=${count}:s=${w}x${h}:fps=30`,
      gradeFilter,
      'format=yuv420p',
    ].filter(Boolean).join(',')
    args.push('-vf', vf)
  }

  args.push(...encoderArgsSync(), '-r', '30', '-frames:v', String(count), '-an', output)
  noteGlobalCpuFallback(onHardwareFallback)
  try {
    await run(FFMPEG, args, { signal })
  } catch (err) {
    if (!isHardwareEncoderFailure(err?.message)) throw err
    markHardwareBroken(err?.message)
    try {
      onHardwareFallback?.()
    } catch {}
    await run(FFMPEG, swapToCpuEncoder(args), { signal })
  }
  return output
}

/**
 * 把一个长镜头按最大帧数切开。前几段吃满上限，最后一段收尾；
 * maxFrames <= 0 表示关闭快剪。
 */
export function planShotSlices(frames, maxFrames) {
  const total = Math.max(0, Math.round(Number(frames) || 0))
  const max = Math.max(0, Math.round(Number(maxFrames) || 0))
  if (!total) return [0]
  if (!max || total <= max) return [total]
  const out = []
  let remain = total
  while (remain > 0) {
    const part = Math.min(max, remain)
    out.push(part)
    remain -= part
  }
  return out
}

/**
 * 跑一次 ffmpeg；硬件编码器开不出会话时换 CPU 参数重跑，并让调用方记账。
 * 转场阶段每条都是最后才跑，一次瞬时的 NVENC/QSV 失败不能让整条渲染白跑。
 * 已经是 CPU 参数就不重试同样的命令，免得把别处的错误当成硬件故障再跑一遍。
 */
async function runWithCpuFallback(args, { signal, timeout, onFallback } = {}) {
  try {
    await run(FFMPEG, args, { signal, timeout })
  } catch (err) {
    if (!isHardwareEncoderFailure(err?.message)) throw err
    if (args.includes('libx264')) throw err
    markHardwareBroken(err?.message)
    try {
      onFallback?.()
    } catch {}
    await run(FFMPEG, swapToCpuEncoder(args), { signal, timeout })
  }
}

/** 把硬件编码参数换成 CPU：与 renderShot 的降级走同一套替换规则。 */
function swapToCpuEncoder(args) {
  const rebuilt = []
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '-c:v') {
      rebuilt.push(...CPU_ENCODER_ARGS)
      i += 1
      while (i + 1 < args.length && ['-preset', '-cq', '-global_quality', '-q:v', '-b:v', '-maxrate', '-bufsize', '-quality', '-qp_i', '-qp_p'].includes(args[i + 1])) i += 2
      continue
    }
    rebuilt.push(args[i])
  }
  return rebuilt
}

/** 把同段多句的无声镜头拼好，再套上这一段的旁白（补齐到段长）。 */
export async function muxSegmentAudio({ video, audio, output, seconds, signal }) {
  const duration = segmentSpan(seconds)
  const pad = `apad=whole_dur=${duration.toFixed(6)},atrim=duration=${duration.toFixed(6)}`
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', video, '-i', audio,
    '-map', '0:v', '-map', '1:a',
    '-c:v', 'copy',
    '-af', pad,
    '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
    '-t', duration.toFixed(6),
    '-movflags', '+faststart',
    output,
  ], { signal })
  return output
}

/**
 * 带淡入淡出的拼接：xfade 必须重编码，所以只在用户开了转场时走这条。
 * 逐段两两合并，避免一次性塞几十个输入。
 */
/** 这段视频有没有音轨。转场拼接时决定要不要做音频交叉淡化。 */
function hasAudioStream(file) {
  return new Promise((resolve, reject) => {
    execFile(FFPROBE, ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index',
      '-of', 'csv=p=0', file], { timeout: 15_000 }, (err, stdout) => {
      // 探测失败不能当成「没有音轨」：renderShot 出来的镜头一定带音轨，
      // fail-open 会把整条旁白悄悄丢掉。交回调用方当失败处理。
      if (err) {
        reject(new Error(`ffprobe 探测音轨失败：${String(err.message).slice(0, 120)}`))
        return
      }
      resolve(String(stdout).trim().length > 0)
    })
  })
}

/** xfade 支持的转场名，插件里只暴露适合说书节奏的几种。 */
export const XFADE_PRESETS = new Set([
  'fade', 'fadeblack', 'dissolve', 'wipeleft', 'wiperight', 'circleopen', 'circleclose', 'smoothleft',
])

/**
 * 转场切片的编码器账本。整批切片必须同一个编码器：中途 latch 翻转（别的项目把硬件
 * 标坏，或长渲染跨过 30 分钟 TTL）会切出硬件/CPU 两种流，-c copy 拼起来从切换点起
 * 花屏却报成功。每片开录前 checkpoint 一次，变了就改用它并记 mixed；发生降级也记
 * mixed，最后一次 concat 必须整片重编码。导出成小函数是为了能直接断言。
 */
export function fadeEncoderGuard(initial = encoderArgsSync(), readCurrent = encoderArgsSync) {
  let current = initial
  let mixed = false
  return {
    args: () => current,
    checkpoint() {
      const next = readCurrent()
      if (next.join('\u0000') !== current.join('\u0000')) {
        current = next
        mixed = true
      }
      return current
    },
    markFallback() { mixed = true },
    get mixed() { return mixed },
  }
}

/** 转场拼接的 concat 参数：混过编码器就不能 -c copy，只能按统一参数重编码。 */
export function fadeConcatArgs(listFile, output, { withAudio = false, reencode = false, encoder = encoderArgsSync() } = {}) {
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile]
  if (reencode) {
    args.push(...encoder, '-r', '30')
    if (withAudio) args.push('-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2')
    else args.push('-an')
  } else {
    args.push('-c', 'copy')
    if (withAudio) args.push('-c:a', 'copy')
  }
  args.push('-movflags', '+faststart', output)
  return args
}

/**
 * 转场拼接：先切片，再转场，最后无损串起来。
 *
 * 早先的写法是「一次 filter_complex 把 n 路输入串成 xfade 链」。镜头一多，
 * ffmpeg 得把所有 1080p 流同时解码进内存等 framesync：实测 40 路输入 0.02×–0.12×，
 * 5 GB 内存、700 多个线程，390 秒的片子要跑将近一小时，最后被任务看门狗砍断。
 *
 * 现在改成三段式，每个 ffmpeg 只吃 1–2 路输入：
 *   1) 每镜正文单独切出来（去掉末尾转场窗口），重编码一次；
 *   2) 每对相邻镜头单独渲一个 fadeSeconds 的转场窗口；
 *   3) 正文、转场交替排好，concat demuxer 直接 copy 拼成整片。
 * 切片和转场互相独立，没有共享输入的隐式 split——上一版在一条图里给同一输入
 * 做 head/body/tail 三个 trim，ffmpeg 会在第二个转场上死锁。
 */
export async function concatWithFade(shotPaths, workDir, output, {
  fadeSeconds = 0.4,
  transition = 'fade',
  signal,
  forceReencode = false,
  onHardwareFallback,
} = {}) {
  const kind = XFADE_PRESETS.has(transition) ? transition : 'fade'
  if (!shotPaths.length) throw new Error('没有可拼接的镜头')
  if (shotPaths.length === 1) {
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-i', shotPaths[0], '-c', 'copy', output], { signal })
    return output
  }

  // 切片必须整批同编码器：中途 latch 翻转/长渲染跨过 TTL 都会切出两种编码的流，
  // -c copy 通常能拼成功，但成片从切换点起解码错误，进度条却报导出成功。
  const encoder = fadeEncoderGuard()
  const noteFallback = () => {
    encoder.markFallback()
    try {
      onHardwareFallback?.()
    } catch {}
  }

  const durations = []
  for (const file of shotPaths) durations.push(await probeStreamDuration(file))
  if (durations.some(secs => !secs)) throw new Error('读不出镜头时长，没法排转场时间轴')
  const withAudio = await hasAudioStream(shotPaths[0])

  // 转场窗口不能吃穿最短的镜头：真遇到超短镜头就整体收窄，避免切出负长度。
  const fade = Math.min(fadeSeconds, Math.min(...durations) * 0.4)
  if (!(fade > 0)) throw new Error('转场时长比整片还长，没法拼接')

  const pieceDir = join(workDir, 'fade')
  await rm(pieceDir, { recursive: true, force: true })
  await mkdir(pieceDir, { recursive: true })

  const pieces = []
  for (let i = 0; i < shotPaths.length; i += 1) {
    const tag = String(i + 1).padStart(3, '0')
    const body = join(pieceDir, `body-${tag}.mp4`)
    // 每段转场会吃掉「前镜末尾 fade 秒」和「后镜开头 fade 秒」；首镜没有前镜、
    // 尾镜没有后镜，所以正文只在内侧各让出 fade 秒，总长才等于 Σdur − (n−1)·fade。
    const start = i === 0 ? 0 : fade
    const end = i === shotPaths.length - 1 ? durations[i] : durations[i] - fade
    await renderBodyPiece(shotPaths[i], body, start, end, withAudio, signal, encoder, noteFallback)
    pieces.push(body)
    if (i < shotPaths.length - 1) {
      const trans = join(pieceDir, `trans-${tag}.mp4`)
      await renderTransitionPiece(shotPaths[i], shotPaths[i + 1], durations[i], trans, kind, fade, withAudio, signal, encoder, noteFallback)
      pieces.push(trans)
    }
  }

  const listFile = join(pieceDir, 'concat.txt')
  await writeFile(listFile, `${pieces.map(path => `file '${path.replace(/'/g, "'\\''")}'`).join('\n')}\n`, 'utf8')
  // 混过编码器（含本轮降级、forceReencode）就直接统一重编码；
  // 只有确定整批同参数时才敢 copy。
  if (forceReencode || encoder.mixed) {
    await run(FFMPEG, fadeConcatArgs(listFile, output, { withAudio, reencode: true, encoder: encoder.checkpoint() }), { signal })
    return output
  }
  try {
    await run(FFMPEG, fadeConcatArgs(listFile, output, { withAudio, reencode: false }), { signal })
  } catch (err) {
    if (signal?.aborted) throw err
    // 切片参数有细微差异时 copy 会拼不起来（时间基/编码参数不完全一致），退回统一重编码。
    await run(FFMPEG, fadeConcatArgs(listFile, output, { withAudio, reencode: true, encoder: encoder.checkpoint() }), { signal })
  }
  return output
}

/** 切出单个镜头的正文段（首尾各让出转场窗口内侧的那一段），重编码成统一参数。 */
async function renderBodyPiece(input, output, startSecs, endSecs, withAudio, signal, fadeEncoder, onFallback) {
  // trim/atrim 的 end 是绝对时间轴，别传成长度
  const start = startSecs.toFixed(6)
  const end = endSecs.toFixed(6)
  const secs = (endSecs - startSecs).toFixed(6)
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', input,
    '-vf', `trim=start=${start}:end=${end},setpts=PTS-STARTPTS,format=yuv420p`]
  if (withAudio) args.push('-af', `atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS`)
  args.push(...fadeEncoder.checkpoint(), '-r', '30')
  if (withAudio) args.push('-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2')
  else args.push('-an')
  args.push('-t', secs, '-movflags', '+faststart', output)
  await runWithCpuFallback(args, { signal, timeout: 10 * 60 * 1000, onFallback })
}

/** 渲一个转场窗口：前镜末尾 fade 秒 与 后镜开头 fade 秒 做 xfade。 */
async function renderTransitionPiece(prev, next, prevDur, output, kind, fade, withAudio, signal, fadeEncoder, onFallback) {
  const f = fade.toFixed(6)
  const start = Math.max(0, prevDur - fade).toFixed(6)
  const chains = [
    `[0:v]trim=start=${start}:duration=${f},setpts=PTS-STARTPTS[v0]`,
    `[1:v]trim=start=0:duration=${f},setpts=PTS-STARTPTS[v1]`,
    `[v0][v1]xfade=transition=${kind}:duration=${f}:offset=0,format=yuv420p[v]`,
  ]
  if (withAudio) {
    chains.push(
      `[0:a]atrim=start=${start}:duration=${f},asetpts=PTS-STARTPTS[a0]`,
      `[1:a]atrim=start=0:duration=${f},asetpts=PTS-STARTPTS[a1]`,
      `[a0][a1]acrossfade=d=${f}:c1=tri:c2=tri[a]`,
    )
  }
  const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', prev, '-i', next,
    '-filter_complex', chains.join(';'), '-map', '[v]']
  if (withAudio) args.push('-map', '[a]')
  args.push(...fadeEncoder.checkpoint(), '-r', '30')
  if (withAudio) args.push('-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2')
  else args.push('-an')
  args.push('-t', f, '-movflags', '+faststart', output)
  await runWithCpuFallback(args, { signal, timeout: 5 * 60 * 1000, onFallback })
}

/**
 * concat 的参数。正常情况同编码参数直接 -c copy；但本轮一旦发生过硬件→CPU 降级，
 * 镜头里就混着两种编码器编出来的流，直接 copy 拼出来的片子部分播放器解不开，
 * 这时改成用当前编码参数重编码一遍。导出成小函数是为了能直接断言参数构造。
 */
export function buildConcatArgs(listFile, output, { hardwareBroken = isHardwareBroken() } = {}) {
  const args = ['-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'concat', '-safe', '0', '-i', listFile]
  if (hardwareBroken) {
    args.push(...encoderArgsSync(), '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2')
  } else {
    args.push('-c', 'copy')
  }
  args.push('-movflags', '+faststart', output)
  return args
}

/**
 * 拼接参数：本轮若发生过硬件→CPU 降级（forceReencode），就必须重编码，
 * 不能等 isHardwareBroken() 的全局 TTL——长渲染跑过 30 分钟后 TTL 会过期，
 * 全局标记变回 false，但这一版镜头确实混了两种编码器编出来的流。导出成小函数是为了能直接断言。
 */
export function shotConcatArgs(listFile, output, { forceReencode = false } = {}) {
  return buildConcatArgs(listFile, output, { hardwareBroken: Boolean(forceReencode) || isHardwareBroken() })
}

/** 按顺序硬接所有镜头。同编码参数时直接 copy，不重编码；本轮降级过则统一重编码。 */
export async function concatShots(shotPaths, workDir, output, { signal, forceReencode } = {}) {
  const listFile = join(workDir, 'concat.txt')
  const lines = shotPaths.map(path => `file '${path.replace(/'/g, "'\\''")}'`)
  await writeFile(listFile, `${lines.join('\n')}\n`, 'utf8')
  await run(FFMPEG, shotConcatArgs(listFile, output, { forceReencode }), { signal })
  return output
}

function srtTime(seconds) {
  const total = Math.max(0, seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = Math.floor(total % 60)
  // 四舍五入到 1000 会生成 ",1000" 这种非法时间码，夹到 999
  const ms = Math.min(999, Math.round((total - Math.floor(total)) * 1000))
  const pad = (n, size = 2) => String(n).padStart(size, '0')
  return `${pad(hours)}:${pad(minutes)}:${pad(secs)},${pad(ms, 3)}`
}

/**
 * 把每段文字拆成跟读的短句：一句话一条字幕，时间按字数占该段音频的比例分配。
 * 整段扔一条 cue 会让整屏字从头挂到尾，看起来像 PPT 而不是旁白字幕。
 */
/** 每段片子在成片里占多长：音频时长 + 一点点尾巴，和 renderShot 保持一致。 */
export const SEGMENT_TAIL = 0.25
/** 视频固定 30fps，段长必须落在整帧上，否则 -t 编出的帧数和字幕时间轴对不上。 */
const FPS = 30

export function segmentSpan(audioSecs) {
  const raw = Math.max(0.8, Number(audioSecs) || 0) + SEGMENT_TAIL
  // 量化到整帧：renderShot 的 -t 和 layoutCues 共用这个值，半帧误差不会逐段累积
  return Math.max(2, Math.round(raw * FPS)) / FPS
}

/**
 * 字幕时间轴。必须和成片的真实时间轴对齐，否则越到后面差得越多：
 * - 每段按 segmentSpan 累加（含尾巴）
 * - 转场会让相邻两段重叠，所以每段之后要减掉 overlap
 * - 片头会让整片往后挪，所有时间加 offset
 */
/** 字幕行宽：中文 17 个汉字，英文 42 个字符（约两行 21 词的节奏）。 */
export const CUE_MAX_CHARS = { zh: 17, en: 42 }

/** 一条字幕最多几行、每行几个字；横屏中文字可以放宽，竖屏仍按 17 字。 */
export function cueMaxChars(width = 1080, height = 1920, language = 'zh') {
  const wide = Number(width) > Number(height)
  if (language === 'en') return wide ? CUE_MAX_CHARS.en : 30
  return wide ? 24 : CUE_MAX_CHARS.zh
}

/**
 * 长句按标点拆成多条 cue 的内容，每块最多 maxChars*maxLines 字。
 * 标点跟着前一块走；单个超长 token 再按上限硬切。
 */
export function splitDisplayChunks(text, maxChars, maxLines = 2, language = 'zh') {
  const source = String(text ?? '').trim()
  if (!source) return []
  // 直接按最终折行结果分组：先排好行，再把最多 maxLines 行并成一条 cue。
  // 这样不会再出现「一条 cue 字数没超、但排版出来三行」的情况。
  const lines = wrapCue(source, maxChars, language).split('\n')
  if (lines.length <= maxLines) return [source]
  const join = language === 'en' ? ' ' : ''
  const chunks = []
  for (let i = 0; i < lines.length; i += maxLines) {
    chunks.push(lines.slice(i, i + maxLines).join(join))
  }
  return chunks
}

export function layoutCues(segments, maxChars = CUE_MAX_CHARS.zh, { overlap = 0, offset = 0, language = 'zh' } = {}) {
  const cues = []
  let cursor = offset
  for (const row of segments) {
    const text = String(row.text ?? '').trim()
    const span = segmentSpan(row.audioSecs)
    const shots = Array.isArray(row.shots) ? row.shots : []
    if (shots.length) {
      // 一句一镜：直接用合成时算出的句界；超过两行的句子拆成多条，时长按字数分
      for (const shot of shots) {
        const cueText = String(shot.text ?? '').trim()
        if (!cueText) continue
        const start = Math.max(0, Number(shot.start) || 0)
        const end = Math.min(span, Math.max(start + 0.2, Number(shot.end) || 0))
        const chunks = splitDisplayChunks(cueText, maxChars, 2, language)
        const total = chunks.reduce((sum, chunk) => sum + [...chunk].length, 0) || 1
        let at = start
        for (const chunk of chunks) {
          const slice = ((end - start) * [...chunk].length) / total
          cues.push({ start: cursor + at, end: cursor + Math.min(end, at + Math.max(0.2, slice)), text: chunk })
          at += slice
        }
      }
    } else if (text) {
      const parts = splitCues(text, maxChars, language)
      const totalChars = parts.reduce((sum, part) => sum + part.length, 0) || 1
      let at = cursor
      for (const part of parts) {
        const slice = (span * part.length) / totalChars
        cues.push({ start: at, end: at + slice, text: part })
        at += slice
      }
    }
    cursor += span - overlap
  }
  return mergeTinyCues(cues, { language, maxChars })
}

/** 按句末标点切短句，单句过长再按语言规则切，保证一块不超过一行。 */
function splitCues(text, maxChars, language = 'zh') {
  const cues = []
  // 英文复用写稿时的切句规则：3.5 / U.S. 这类句点不会被误当成句末
  const sentences = language === 'en'
    ? splitSentences(text)
    : String(text).match(/[^。！？…]+[。！？…]*/g) ?? [text]
  for (const sentence of sentences) {
    const head = sentence.trim()
    if (!head) continue
    if (head.length <= maxChars) {
      cues.push(head)
      continue
    }
    if (language === 'en') {
      // 英文只能按单词断，绝不切单词中间
      cues.push(...wrapEnglishWords(head, maxChars))
      continue
    }
    let current = ''
    for (const part of head.match(/[^，、；：]+[，、；：]?/g) ?? [head]) {
      if (current && [...current].length + [...part].length > maxChars) {
        cues.push(current)
        current = part
      } else {
        current += part
      }
      while ([...current].length > maxChars) {
        const chars = [...current]
        const cut = safeCut(chars, maxChars)
        cues.push(chars.slice(0, cut).join(''))
        current = chars.slice(cut).join('')
      }
    }
    if (current) cues.push(current)
  }
  return cues.length ? cues : [String(text).trim()]
}

/** 把一段英文按单词折行，返回每一行的文本（行内不切断单词）。 */
function wrapEnglishWords(text, maxChars) {
  const lines = []
  let current = ''
  for (const word of String(text).trim().split(/\s+/)) {
    if (!word) continue
    // 单个超长词（URL / 连字符）没有空格可断，只能硬切，但这是罕见兜底
    if (word.length > maxChars) {
      if (current) {
        lines.push(current)
        current = ''
      }
      for (let i = 0; i < word.length; i += maxChars) lines.push(word.slice(i, i + maxChars))
      continue
    }
    const next = current ? `${current} ${word}` : word
    if (next.length > maxChars) {
      lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : [String(text).trim()]
}

/** 按分段拼一条 SRT。 */
export function buildSrt(segments, options = {}) {
  const language = options.language === 'en' ? 'en' : 'zh'
  const maxChars = cueMaxChars(options.width, options.height, language)
  return layoutCues(segments, maxChars, { ...options, language })
    .map((cue, index) => [
      String(index + 1),
      `${srtTime(cue.start)} --> ${srtTime(cue.end)}`,
      wrapCue(cue.text, maxChars, language),
      '',
    ].join('\n'))
    .join('\n')
}

// 收尾标点不能单独落在下一行行首。硬切时把前一个字一起挪过去，
// 让下一行至少以「字。/字，"」开头，而不是只剩一个句号在闪。
const NO_LINE_START = new Set([...'。！？…，、；：）】》」』”’"'])
const LATIN_CHAR = /[A-Za-z0-9]/

/** 中文超宽时的安全断点：不拆拉丁词/数字串，不让收尾标点独占行首。 */
function safeCut(chars, maxChars) {
  let cut = Math.min(maxChars, chars.length)
  if (cut <= 0 || cut >= chars.length) return cut
  if (LATIN_CHAR.test(chars[cut - 1]) && LATIN_CHAR.test(chars[cut])) {
    let start = cut
    while (start > 0 && LATIN_CHAR.test(chars[start - 1])) start -= 1
    // 整个词比一行还长时没有更靠前的断点，只能硬切
    if (start > 0) cut = start
  }
  while (cut > 0 && cut < chars.length && NO_LINE_START.has(chars[cut])) cut -= 1
  return cut > 0 ? cut : Math.min(maxChars, chars.length)
}

export function wrapCue(text, maxChars = CUE_MAX_CHARS.zh, language = 'zh') {
  const source = String(text)
  if (language === 'en') return wrapEnglishWords(source, maxChars).join('\n')
  const lines = []
  // 尽量装满一行：标点跟着前一个分句走，不按句号强制换行，
  // 否则 24 字一行时短句会被拆成很多半行。
  const tokens = source.match(/[^，、；：。！？…]+[，、；：。！？…]*/g) ?? [source]
  let current = ''
  for (const token of tokens) {
    if (current && [...current].length + [...token].length > maxChars) {
      lines.push(current)
      current = token
    } else {
      current += token
    }
    while ([...current].length > maxChars) {
      const chars = [...current]
      const cut = safeCut(chars, maxChars)
      lines.push(chars.slice(0, cut).join(''))
      current = chars.slice(cut).join('')
    }
  }
  if (current) lines.push(current)
  return (lines.length ? lines : [source.trim()]).join('\n')
}

// 0.2–0.5 秒的短 cue 在成片里就是一闪；并进相邻 cue，别让观众追着字看。
const TINY_CUE_SECONDS = 0.6

function mergeTinyCues(cues, { language = 'zh', maxChars = CUE_MAX_CHARS.zh, maxLines = 2 } = {}) {
  const out = []
  for (const cue of cues) {
    const prev = out[out.length - 1]
    if (!prev) {
      out.push({ ...cue })
      continue
    }
    const tiny = cue.end - cue.start < TINY_CUE_SECONDS
    const punctuationOnly = !/[\p{L}\p{N}]/u.test(String(cue.text ?? ''))
    // 英文只在两个词之间补空格；并入一个孤立的句号时不要变成「word .」
    const joined = `${prev.text}${language === 'en' && !punctuationOnly ? ' ' : ''}${cue.text}`
    const fits = [...joined].length <= maxChars * maxLines
    if ((tiny || punctuationOnly) && fits && cue.start <= prev.end + 0.05) {
      prev.text = joined
      prev.end = Math.max(prev.end, cue.end)
    } else {
      out.push({ ...cue })
    }
  }
  return out
}

/**
 * ASS 文本转义：{ } 会被 libass 当成 override 块（块里的字被吞掉、还会改样式），
 * \N \n 是换行、\h 是空格。改稿时贴入代码/公式/占位符很常见，宁可显示成全角，
 * 也不能让字幕静默缺字。
 */
export function escapeAssText(text) {
  return String(text ?? '')
    .replace(/[{}]/g, ch => (ch === '{' ? '｛' : '｝'))
    .replace(/\\/g, '＼')
}

function assTime(seconds) {
  const total = Math.max(0, seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = Math.floor(total % 60)
  const cs = Math.min(99, Math.round((total - Math.floor(total)) * 100))
  const pad = (n, size = 2) => String(n).padStart(size, '0')
  return `${hours}:${pad(minutes)}:${pad(secs)}.${pad(cs)}`
}

/**
 * 烧录用 ASS：必须在文件头写 PlayResX/PlayResY，否则 libass 会按默认 384×288
 * 排版，字号被放大数倍、位置跑到画面外。
 */
function assHeader({ width = 1080, height = 1920, language = 'zh' } = {}) {
  // 英文字幕用拉丁字体：WenQuanYi 有拉丁字形，但字重和标点间距是按中文调的。
  const lang = language === 'en' ? 'en' : 'zh'
  const font = lang === 'en' ? 'DejaVu Sans' : 'WenQuanYi Zen Hei'
  // 中文长解说在手机上看得多：0.058 在 1080p 约 63px，比原来的 56px 明显好读。
  const fontSize = Math.round(Math.min(width, height) * (lang === 'en' ? 0.048 : 0.058))
  const marginV = Math.round(height * 0.125)
  const marginH = Math.round(width * 0.075)
  return {
    lang,
    head: [
      '[Script Info]',
      'ScriptType: v4.00+',
      `PlayResX: ${width}`,
      `PlayResY: ${height}`,
      'WrapStyle: 2',
      'ScaledBorderAndShadow: yes',
      '',
      '[V4+ Styles]',
      'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
      `Style: Default,${font},${fontSize},&H00FFFFFF,&H00FFFFFF,&H99101010,&H00000000,0,0,0,0,100,100,0,0,1,${Math.max(4, Math.round(fontSize * 0.09))},${Math.max(1, Math.round(fontSize * 0.02))},2,${marginH},${marginH},${marginV},1`,
      '',
      '[Events]',
      'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    ],
  }
}

export function buildAss(segments, { width = 1080, height = 1920, overlap = 0, offset = 0, language = 'zh' } = {}) {
  // 行宽跟着画幅走：横屏中文 24 字、英文 42 字符；竖屏中文 17 字、英文 30 字符。
  const { lang, head } = assHeader({ width, height, language })
  const maxChars = cueMaxChars(width, height, lang)
  const events = layoutCues(segments, maxChars, { overlap, offset, language: lang }).map(cue =>
    `Dialogue: 0,${assTime(cue.start)},${assTime(cue.end)},Default,,0,0,0,,${wrapCue(escapeAssText(cue.text), maxChars, lang).split('\n').join('\\N')}`)
  return `${head.concat(events).join('\n')}\n`
}

/**
 * SRT 换行是排版折行：中文行之间不补空格，英文/数字行之间补一个；
 * 中英混排时只在断点两侧都是 ASCII 字母/数字时才补，避免 machine learning 粘成一个词。
 */
function joinSrtLines(parts) {
  let out = ''
  for (const raw of Array.isArray(parts) ? parts : []) {
    const part = String(raw ?? '').trim()
    if (!part) continue
    if (!out) { out = part; continue }
    const prev = out[out.length - 1]
    const next = part[0]
    out += /[A-Za-z0-9]/.test(prev) && /[A-Za-z0-9]/.test(next) ? ' ' + part : part
  }
  return out
}

/**
 * 解析 SRT 成 cue。竖版派生片必须沿用成片已经对齐好的时间轴，
 * 不能重新按段落推算——成片里的句界是渲染时按停顿切出来的。
 */
export function parseSrt(text) {
  const source = String(text ?? '').replace(/\r\n?/g, '\n').trim()
  if (!source) return []
  const cues = []
  for (const block of source.split(/\n{2,}/)) {
    const lines = block.split('\n')
    const timeLine = lines.findIndex(line => line.includes('-->'))
    if (timeLine < 0) continue
    const match = /^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/.exec(lines[timeLine].trim())
    if (!match) continue
    const start = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4].padEnd(3, '0').slice(0, 3)) / 1000
    const end = Number(match[5]) * 3600 + Number(match[6]) * 60 + Number(match[7]) + Number(match[8].padEnd(3, '0').slice(0, 3)) / 1000
    if (!(end > start)) continue
    const parts = lines.slice(timeLine + 1).map(line => line.trim()).filter(Boolean)
    if (!parts.length) continue
    // 中文 SRT 的换行是排版折行，拼回去不能加空格；英文行间必须留一个空格。
    const body = joinSrtLines(parts)
    cues.push({ start, end, text: body })
  }
  return cues
}

/** 用现成 cue 生成 ASS；只重排字号与行宽，不改时间轴。 */
export function buildAssFromCues(cues, { width = 1080, height = 1920, language = 'zh' } = {}) {
  const { lang, head } = assHeader({ width, height, language })
  const maxChars = cueMaxChars(width, height, lang)
  const events = (Array.isArray(cues) ? cues : []).map(cue =>
    `Dialogue: 0,${assTime(cue.start)},${assTime(cue.end)},Default,,0,0,0,,${wrapCue(escapeAssText(cue.text), maxChars, lang).split('\n').join('\\N')}`)
  return `${head.concat(events).join('\n')}\n`
}

/**
 * 把字幕压进画面。传 ASS 文件，样式与画布尺寸都写在文件头里。
 */
export async function burnSubtitles(input, subtitleFile, output, { signal } = {}) {
  const filter = `subtitles=${escapeFilterPath(subtitleFile)}`
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', input,
    '-vf', filter,
    ...encoderArgsSync(),
    '-c:a', 'copy', '-movflags', '+faststart',
    output,
  ], { signal })
  return output
}

/**
 * 横屏母版派生竖版：16:9 画面居中，上下用同一画面的模糊放大版补满。
 * 字幕仍按原 SRT 的时间轴重新压一遍（字号和行宽按 1080×1920 重排），
 * 所以必须传无烧字幕的干净母版；没有干净母版才退回带字幕的成片。
 */
export async function renderVerticalRendition(input, output, {
  subtitleFile = '', width = 1080, height = 1920, signal,
} = {}) {
  const w = Math.max(2, Math.round((Number(width) || 1080) / 2) * 2)
  const h = Math.max(2, Math.round((Number(height) || 1920) / 2) * 2)
  // 背景先缩到 1/4 再模糊，最后放大：观感几乎一样，编码快很多。
  const bw = Math.max(2, Math.round(w / 4 / 2) * 2)
  const bh = Math.max(2, Math.round(h / 4 / 2) * 2)
  const blur = Math.max(4, Math.round(Math.min(bw, bh) * 0.06))
  const shift = Math.round(h * 0.05)
  const chains = [
    '[0:v]split=2[bg][fg]',
    `[bg]scale=${bw}:${bh}:force_original_aspect_ratio=increase,crop=${bw}:${bh},`
      + `gblur=sigma=${blur},scale=${w}:${h}:flags=bicubic,eq=brightness=-0.12:saturation=0.82[bgv]`,
    `[fg]scale=${w}:-2[fgv]`,
    `[bgv][fgv]overlay=(W-w)/2:(H-h)/2-${shift}[base]`,
  ]
  let videoMap = '[base]'
  if (subtitleFile) {
    chains.push(`[base]subtitles=${escapeFilterPath(subtitleFile)}[outv]`)
    videoMap = '[outv]'
  }
  // 派生片是二次编码，CPU 上用 veryfast 就够；有硬件编码器时直接用。
  // 硬件刚翻过车（isHardwareBroken）就不能再试；中途失败还要像主渲染一样回退 CPU。
  const enc = await resolveEncoder()
  const useHardware = enc.hardware && !isHardwareBroken()
  const cpuArgs = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p']
  const argsFor = videoArgs => [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', input,
    '-filter_complex', chains.join(';'),
    '-map', videoMap,
    '-map', '0:a?',
    ...videoArgs,
    '-c:a', 'copy', '-movflags', '+faststart',
    output,
  ]
  try {
    await run(FFMPEG, argsFor(useHardware ? enc.args : cpuArgs), { signal })
  } catch (err) {
    if (!useHardware || !isHardwareEncoderFailure(err?.message)) throw err
    markHardwareBroken(err.message)
    await run(FFMPEG, argsFor(cpuArgs), { signal })
  }
  return output
}

/**
 * 把背景音乐铺到成片底下：循环 BGM 到片子长度，首尾淡入淡出；
 * duck=true 时用旁白做 sidechain，旁白一响音乐自动压低（不用手调音量关键帧）。
 */
export async function mixBackgroundMusic(input, output, { file, volume = 0.18, duck = true, duration, signal } = {}) {
  const secs = Number(duration) > 0 ? Number(duration) : await probeDuration(input)
  if (!secs) throw new Error('读不出成片时长，没法混背景音乐')
  const vol = Math.max(0, Math.min(1, Number(volume) || 0))
  const fadeIn = Math.min(2, Math.max(0.3, secs / 10))
  const fadeOut = Math.min(3, Math.max(0.5, secs / 5))
  const fadeOutStart = Math.max(0, secs - fadeOut)
  // 两条链统一成 44.1k 立体声浮点，sidechaincompress / amix 才不会因采样格式不同拒绝
  const format = 'aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo'
  const chains = [
    `[1:a]${format},volume=${vol.toFixed(3)},atrim=duration=${secs.toFixed(3)},asetpts=PTS-STARTPTS,`
      + `afade=t=in:st=0:d=${fadeIn.toFixed(2)},afade=t=out:st=${fadeOutStart.toFixed(3)}:d=${fadeOut.toFixed(2)}[bgm]`,
  ]
  if (duck) {
    chains.push(`[0:a]${format},asplit=2[voice][sc]`)
    chains.push('[bgm][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[ducked]')
    chains.push('[voice][ducked]amix=inputs=2:duration=first:normalize=0[aout]')
  } else {
    chains.push(`[0:a]${format}[voice]`)
    chains.push('[voice][bgm]amix=inputs=2:duration=first:normalize=0[aout]')
  }
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', input,
    // BGM 比片子短时循环；最后用 -t / atrim 收到片子长度
    '-stream_loop', '-1', '-i', file,
    '-filter_complex', chains.join(';'),
    '-map', '0:v:0', '-map', '[aout]',
    '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
    '-t', secs.toFixed(3),
    '-movflags', '+faststart',
    output,
  ], { signal })
  return output
}

/**
 * 响度归一：平台按约 -14 LUFS 播放，源片偏小会被整体拉响，动态和手机外放都吃亏。
 * 只重编码音频，视频流直接 copy；单遍 loudnorm 对旁白足够，不额外跑测量遍。
 */
export async function normalizeLoudness(input, output, {
  target = -14, truePeak = -1, lra = 11, duration, signal,
} = {}) {
  const secs = Number(duration) > 0 ? Number(duration) : await probeDuration(input)
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', input,
    '-map', '0:v:0', '-map', '0:a:0',
    '-af', `loudnorm=I=${target}:TP=${truePeak}:LRA=${lra}`,
    '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
  ]
  // 音频滤镜可能吐出零点几秒的尾巴；用原时长裁掉，音画才不会越到后面越差
  if (secs > 0) args.push('-t', secs.toFixed(3))
  args.push('-movflags', '+faststart', output)
  await run(FFMPEG, args, { signal })
  return output
}

/** ffmpeg 的 filter 参数里，盘符和冒号要转义。 */
function escapeFilterPath(path) {
  // ffmpeg 的 filtergraph 有两级解析：冒号要两个反斜杠，单引号要三个；
  // , ; [ ] 也是语法字符，必须加反斜杠，否则目录名含这些字符时 subtitles= 会被截断。
  return String(path)
    .replace(/\\/g, '/')
    .replace(/:/g, '\\\\:')
    .replace(/'/g, "\\\\\\'")
    .replace(/([,;\[\]])/g, '\\$1')
}

export async function listShots(dir) {
  try {
    return (await readdir(dir)).filter(name => name.endsWith('.mp4')).sort()
  } catch {
    return []
  }
}
