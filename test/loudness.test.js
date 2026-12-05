// 响度归一：手机外放和 YouTube 都按 -14 LUFS 播放，源片 -23 LUFS 会被拉响。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { normalizeLoudness, probeDuration } from '../src/render.js'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'

function run(bin, args) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 32 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(String(stderr || err.message).slice(-400)))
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

test('normalizeLoudness 把 -20 dB 测试音拉到 -14 LUFS 附近', { timeout: 120_000 }, async t => {
  if (!(await hasTool(FFMPEG))) return t.skip('本机没有 ffmpeg，跳过真机响度回归')
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-loudness-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const input = join(dir, 'in.mp4')
  const output = join(dir, 'out.mp4')
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'color=c=black:s=320x180:d=5',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=5',
    '-af', 'volume=-20dB',
    '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', input,
  ])
  await normalizeLoudness(input, output, {})
  const before = await probeDuration(input)
  const after = await probeDuration(output)
  assert.ok(Math.abs(after - before) < 0.2, `时长被改变：${before} → ${after}`)

  const { stderr } = await run(FFMPEG, [
    '-hide_banner', '-nostats', '-i', output,
    '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-',
  ])
  // ebur128 在分析过程中会持续打印 I/Peak；要取最后一条汇总，不能取第一帧的瞬时值
  const integrated = [...stderr.matchAll(/I:\s*(-?[\d.]+)\s*LUFS/g)].pop()
  const peak = [...stderr.matchAll(/Peak:\s*(-?[\d.]+)\s*dBFS/g)].pop()
  assert.ok(integrated, '读不出积分响度')
  assert.ok(Math.abs(Number(integrated[1]) + 14) <= 3, `积分响度 ${integrated[1]} LUFS，目标 -14`)
  assert.ok(peak && Number(peak[1]) <= -0.5, `真峰值 ${peak?.[1]} dBFS，目标 ≤ -0.5`)
})
