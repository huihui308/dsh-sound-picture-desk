import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  encoderInfo,
  isHardwareBroken,
  markHardwareBroken,
  resetHardwareBroken,
} from '../src/encoders.js'

test('硬件故障 latch 有 30 分钟 TTL：过期后允许重新尝试硬件', () => {
  const realNow = Date.now
  let now = realNow()
  Date.now = () => now
  try {
    resetHardwareBroken()
    assert.equal(isHardwareBroken(), false)

    markHardwareBroken('nvenc: OpenEncodeSessionEx failed')
    assert.equal(isHardwareBroken(), true)

    now += 29 * 60 * 1000
    assert.equal(isHardwareBroken(), true) // TTL 内仍视为坏

    now += 2 * 60 * 1000 // 31 分钟：超出 TTL
    assert.equal(isHardwareBroken(), false) // 自动失效，可以再试硬件

    // 过期后再次翻车会重新计时，而不是沿用旧状态
    markHardwareBroken('again')
    assert.equal(isHardwareBroken(), true)
  } finally {
    Date.now = realNow
    resetHardwareBroken()
  }
})

test('encoderInfo 暴露故障状态字段，原有字段保持不变', async () => {
  resetHardwareBroken()
  const info = await encoderInfo()
  assert.equal(typeof info.id, 'string')
  assert.equal(typeof info.label, 'string')
  assert.equal(typeof info.hardware, 'boolean')
  assert.equal(typeof info.forced, 'boolean')
  assert.equal(info.broken, false)
  assert.equal(info.brokenReason, null)
  assert.equal(info.brokenAt, null)

  markHardwareBroken('qsv: device not found')
  const broken = await encoderInfo()
  assert.equal(broken.broken, true)
  assert.equal(broken.brokenReason, 'qsv: device not found')
  assert.match(broken.brokenAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(broken.id, info.id) // 探测结果不受 latch 影响
  resetHardwareBroken()
})

test('markHardwareBroken 在有效期内只告警一次，reset 后清空', () => {
  resetHardwareBroken()
  const originalWarn = console.warn
  const warnings = []
  console.warn = (...args) => warnings.push(args.map(String).join(' '))
  try {
    markHardwareBroken('第一把翻车')
    markHardwareBroken('第二把翻车')
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /第一把翻车/)
    assert.match(warnings[0], /30 分钟内不再尝试硬件/)

    resetHardwareBroken()
    assert.equal(isHardwareBroken(), false)
    markHardwareBroken('重置后再翻车')
    assert.equal(warnings.length, 2)
  } finally {
    console.warn = originalWarn
    resetHardwareBroken()
  }
})

test('并发探测只跑一轮；探测失败的负结果过期后会重探，不会永久锁死 CPU',
  { skip: process.platform === 'win32' && '假 ffmpeg 需要 POSIX sh' }, async () => {
    const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-enc-'))
    const fake = join(dir, 'fake-ffmpeg.sh')
    const counter = join(dir, 'calls')
    const okFile = join(dir, 'hardware-ok')
    await writeFile(counter, '')
    await writeFile(fake, [
      '#!/bin/sh',
      'printf x >> "$PICTURE_DESK_FAKE_COUNTER"',
      '[ -f "$PICTURE_DESK_FAKE_OK" ] && exit 0',
      'exit 1',
      '',
    ].join('\n'), { mode: 0o755 })

    const saved = {
      ffmpeg: process.env.PICTURE_DESK_FFMPEG,
      encoder: process.env.PICTURE_DESK_ENCODER,
      legacyEncoder: process.env.STORY_DESK_ENCODER,
      counter: process.env.PICTURE_DESK_FAKE_COUNTER,
      ok: process.env.PICTURE_DESK_FAKE_OK,
    }
    const restore = key => {
      const value = saved[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    // 用带 query 的动态 import 拿一份独立模块实例：FFMPEG 在模块加载时就固定了，
    // 这样能换成本地假 ffmpeg，又不会污染本文件顶部那份用真实 ffmpeg 的实例
    process.env.PICTURE_DESK_FFMPEG = fake
    delete process.env.PICTURE_DESK_ENCODER
    delete process.env.STORY_DESK_ENCODER
    process.env.PICTURE_DESK_FAKE_COUNTER = counter
    process.env.PICTURE_DESK_FAKE_OK = okFile
    const realNow = Date.now
    let now = realNow()
    Date.now = () => now
    const calls = async () => (await readFile(counter, 'utf8')).length
    try {
      const { resolveEncoder } = await import(`../src/encoders.js?fake-ffmpeg=${now}`)
      // 假 ffmpeg 永远失败：每轮探测把所有候选跑一遍（macOS 的 VideoToolbox 还有一套兜底参数）
      const perRound = process.platform === 'darwin' ? 5 : 3
      const [a, b, c] = await Promise.all([resolveEncoder(), resolveEncoder(), resolveEncoder()])
      assert.equal(a.id, 'libx264')
      assert.equal(a.hardware, false)
      assert.equal(b, a, '并发调用应共享同一次探测的结果')
      assert.equal(c, a)
      assert.equal(await calls(), perRound, '三个并发调用只该起一轮探测')

      // 负结果在 TTL 内继续走缓存，不再起 ffmpeg
      assert.equal(await resolveEncoder(), a)
      assert.equal(await calls(), perRound)

      await writeFile(okFile, 'ok') // 硬件这时可用了，但负结果 TTL 还没到
      assert.equal((await resolveEncoder()).id, 'libx264')
      assert.equal(await calls(), perRound)

      // 越过 10 分钟负结果 TTL：必须重探，不能像以前那样永久用 libx264 到重启
      now += 11 * 60 * 1000
      const recovered = await resolveEncoder()
      assert.equal(recovered.id, process.platform === 'darwin' ? 'h264_videotoolbox' : 'h264_nvenc')
      assert.equal(recovered.hardware, true)
      assert.ok((await calls()) > perRound, '过期后应重新起 ffmpeg 探测')
    } finally {
      Date.now = realNow
      restore('ffmpeg')
      restore('encoder')
      restore('legacyEncoder')
      restore('counter')
      restore('ok')
      await rm(dir, { recursive: true, force: true })
    }
  })
