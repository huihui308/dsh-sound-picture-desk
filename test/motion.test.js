// 运镜：auto 的确定性、横移表达式方向，以及真机渲染出来确实在动。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { MOTION_MODES, panZoompan, pickMotion, renderShotClip } from '../src/render.js'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
const FFPROBE = process.env.PICTURE_DESK_FFPROBE || process.env.STORY_DESK_FFPROBE || 'ffprobe'

function run(bin, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 32 * 1024 * 1024, ...opts }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${bin} 失败：${String(stderr || err.message).slice(-300)}`))
      else resolve({ stdout, stderr })
    })
  })
}

async function hasTool(bin) {
  try {
    await run(bin, ['-version'], { timeout: 15_000 })
    return true
  } catch {
    return false
  }
}

/** 导出某一帧的中心 1×1 像素（rgb24 三字节）。 */
async function centerPixel(file, frame, work) {
  const raw = join(work, `px-${frame}.raw`)
  await run(FFMPEG, [
    '-y', '-v', 'error', '-i', file,
    '-vf', `select='eq(n\\,${frame})',scale=640:360,crop=1:1:320:180,format=rgb24`,
    '-frames:v', '1', '-f', 'rawvideo', raw,
  ])
  const buffer = await readFile(raw)
  return [buffer[0], buffer[1], buffer[2]]
}

test('pickMotion：auto 确定性，具体运镜原样返回', () => {
  assert.deepEqual(MOTION_MODES, ['auto', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'tilt-up', 'tilt-down', 'none'])
  // 同一个 seed 两次结果必须一致，重渲才不会换运动
  assert.equal(pickMotion('auto', 7), pickMotion('auto', 7))
  // auto 只会落到具体运动上，绝不返回 auto
  for (let seed = 0; seed < 40; seed += 1) {
    const mode = pickMotion('auto', seed)
    assert.notEqual(mode, 'auto')
    assert.ok(MOTION_MODES.includes(mode), `未知运镜 ${mode}`)
  }
  // 不同 seed 要能落出不同运动，否则等于没轮换
  const kinds = new Set(Array.from({ length: 40 }, (_, i) => pickMotion('auto', i)))
  assert.ok(kinds.size >= 4, `auto 只落出 ${[...kinds].join('/')}`)
  assert.equal(pickMotion('zoom-in', 3), 'zoom-in')
  assert.equal(pickMotion('none', 3), 'none')
  // 未知值兜底成推近，不要抛错把整条片卡住
  assert.equal(pickMotion('bogus'), 'zoom-in')
  assert.equal(pickMotion(undefined), 'zoom-in')
})

test('panZoompan：只有横移/上摇返回表达式，方向用 ix/iy 的余量', () => {
  assert.equal(panZoompan('zoom-in', 100), null)
  assert.equal(panZoompan('zoom-out', 100), null)
  assert.equal(panZoompan('none', 100), null)

  const right = panZoompan('pan-right', 100)
  assert.match(right, /^z='1\.180':x='\(iw-iw\/zoom\)\*\(1-cos\(PI\*on\/99\)\)\/2':y='ih\/2-\(ih\/zoom\/2\)'$/)
  const left = panZoompan('pan-left', 100)
  assert.match(left, /^z='1\.180':x='\(iw-iw\/zoom\)-\(iw-iw\/zoom\)\*\(1-cos\(PI\*on\/99\)\)\/2':y=/)
  const up = panZoompan('tilt-up', 100)
  assert.match(up, /:x='iw\/2-\(iw\/zoom\/2\)':y='\(ih-ih\/zoom\)-/)
  const down = panZoompan('tilt-down', 100)
  assert.match(down, /:x='iw\/2-\(iw\/zoom\/2\)':y='\(ih-ih\/zoom\)\*/)
  // 帧数为 1 时不能出现除以 0：span 至少是 1
  assert.match(panZoompan('pan-right', 1), /on\/1\)/)
})

test('真机渲染：pan-right 从画面左侧摇到右侧，none 保持不动', async t => {
  if (!(await hasTool(FFMPEG)) || !(await hasTool(FFPROBE))) {
    t.skip('没有 ffmpeg/ffprobe')
    return
  }
  const work = await mkdtemp(join(tmpdir(), 'motion-'))
  try {
    // 左半红、右半蓝的测试图：看中心像素落在哪一半，就知道取景框走到哪
    const image = join(work, 'half.png')
    await run(FFMPEG, ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=800x450',
      '-vf', 'drawbox=x=400:y=0:w=400:h=450:color=blue:t=fill', '-frames:v', '1', image])

    const pan = join(work, 'pan.mp4')
    await renderShotClip({ image, output: pan, frames: 48, width: 640, height: 360, motion: 'pan-right', motionSeed: 5 })
    const probe = await run(FFPROBE, ['-v', 'error', '-count_frames', '-select_streams', 'v:0',
      '-show_entries', 'stream=nb_read_frames,width,height', '-of', 'json', pan])
    const stream = JSON.parse(probe.stdout).streams[0]
    assert.equal(Number(stream.nb_read_frames), 48)
    assert.equal(stream.width, 640)
    assert.equal(stream.height, 360)

    const first = await centerPixel(pan, 0, work)
    const last = await centerPixel(pan, 47, work)
    // 第 0 帧取景框在左端 → 中心看到红色；最后一帧移到右端 → 蓝色
    assert.ok(first[0] > 180 && first[2] < 90, `首帧应是红：${first}`)
    assert.ok(last[2] > 180 && last[0] < 90, `末帧应是蓝：${last}`)

    const still = join(work, 'still.mp4')
    await renderShotClip({ image, output: still, frames: 48, width: 640, height: 360, motion: 'none' })
    const s0 = await centerPixel(still, 0, work)
    const s1 = await centerPixel(still, 47, work)
    assert.deepEqual(s0, s1)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
})
