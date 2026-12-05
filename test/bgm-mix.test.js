// 背景音乐混音：旁白轨是静的，成片必须还能听到 BGM；时长不能被 BGM 拉长。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { mixBackgroundMusic, probeDuration } from '../src/render.js'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'

function run(bin, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 32 * 1024 * 1024, ...opts }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error(`${bin} 失败：${String(stderr || err.message).slice(-400)}`))
        return
      }
      resolve({ stdout, stderr })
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

async function meanVolume(file) {
  const { stderr } = await run(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'])
  const match = /mean_volume:\s*(-?[\d.]+)\s*dB/.exec(stderr)
  assert.ok(match, '读不出 mean_volume')
  return Number(match[1])
}

/** 只量一个窄频段的电平，用来区分旁白（440Hz）和 BGM（880Hz）。 */
async function bandVolume(file, hz) {
  const { stderr } = await run(FFMPEG, [
    '-hide_banner', '-nostats', '-i', file,
    '-af', `bandpass=f=${hz}:width_type=h:w=80,volumedetect`, '-f', 'null', '-',
  ])
  const match = /mean_volume:\s*(-?[\d.]+)\s*dB/.exec(stderr)
  assert.ok(match, '读不出频段 mean_volume')
  return Number(match[1])
}

test('混 BGM：旁白静音时成片仍有音乐，时长以视频为准', { timeout: 120_000 }, async t => {
  if (!(await hasTool(FFMPEG))) return t.skip('本机没有 ffmpeg，跳过真机混音')
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-bgm-'))
  try {
    const input = join(dir, 'in.mp4')
    const bgm = join(dir, 'bgm.mp3')
    const output = join(dir, 'out.mp4')
    // 2 秒画面 + 静音旁白轨
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=black:s=320x180:d=2',
      '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
      '-t', '2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', input])
    // 1 秒 BGM，混音时要循环到 2 秒
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
      '-c:a', 'libmp3lame', '-b:a', '64k', bgm])

    await mixBackgroundMusic(input, output, { file: bgm, volume: 0.6, duck: true, duration: 2 })

    const secs = await probeDuration(output)
    assert.ok(secs > 1.8 && secs < 2.4, `成片时长应约 2 秒，实际 ${secs}`)
    const volume = await meanVolume(output)
    assert.ok(volume > -50, `旁白静音时应该能听到 BGM，实际 mean_volume=${volume}dB`)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('混 BGM：duck=false 不压旁白也不压音乐，duck=true 只压音乐', { timeout: 120_000 }, async t => {
  if (!(await hasTool(FFMPEG))) return t.skip('本机没有 ffmpeg，跳过真机混音')
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-bgm-noduck-'))
  try {
    const input = join(dir, 'in.mp4')
    const bgm = join(dir, 'bgm.mp3')
    const output = join(dir, 'out.mp4')
    const ducked = join(dir, 'ducked.mp4')
    const control = join(dir, 'control.mp4')
    // 旁白 440Hz、BGM 880Hz：分频段量，才能验证谁被压了
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'color=c=black:s=320x180:d=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
      '-t', '2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', input])
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'sine=frequency=880:duration=2',
      '-c:a', 'libmp3lame', '-b:a', '64k', bgm])

    await mixBackgroundMusic(input, output, { file: bgm, volume: 0.6, duck: false, duration: 2 })
    await mixBackgroundMusic(input, ducked, { file: bgm, volume: 0.6, duck: true, duration: 2 })
    // 对照：BGM 音量为 0，只保留同一套混音/重编码里的旁白
    await mixBackgroundMusic(input, control, { file: bgm, volume: 0, duck: false, duration: 2 })
    assert.ok(Math.abs(await probeDuration(output) - 2) < 0.4)

    const voice = await bandVolume(output, 440)
    const voiceControl = await bandVolume(control, 440)
    const music = await bandVolume(output, 880)
    const musicDuck = await bandVolume(ducked, 880)
    const musicControl = await bandVolume(control, 880)
    assert.ok(Math.abs(voice - voiceControl) < 1.5, `duck=false 不该改变旁白电平：${voice} vs ${voiceControl}`)
    assert.ok(music - musicControl > 4, `duck=false 应保留 BGM：${music} vs ${musicControl}`)
    assert.ok(music - musicDuck > 4, `duck=true 应压低 BGM：${music} vs ${musicDuck}`)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
