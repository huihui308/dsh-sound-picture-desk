// Replace only the second shot of segment 1, then rebuild the final cut.
// This avoids re-rendering all 160 shots after a single still change.
// Usage: node scripts/hg-refresh-s001-2.mjs
import { copyFile, readdir, rename, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'
import {
  burnSubtitles,
  concatShots,
  mixBackgroundMusic,
  muxSegmentAudio,
  normalizeLoudness,
  probeDuration,
  renderShotClip,
} from '../src/render.js'

const ITEM = 'bk_54f51bed60f5'
const ROOT = '/mnt/sdb1/agent/dsh-home/sound-picture-desk/projects/bk_54f51bed60f5'
const BGM = '/home/david/.dsh/sound-picture-desk/assets/bgm/hg-ambient-1995-norm.mp3'
const FPS = 30

const store = new Store()
const state = await store.read()
const item = state.items.find(row => row.id === ITEM)
if (!item) throw new Error('project not found')
const settings = item.settings ?? {}
const dirs = {
  base: ROOT,
  work: join(ROOT, 'work'),
  renders: join(ROOT, 'renders'),
}

const seg = item.segments[0]
if (!seg?.shots?.[1] || seg.shots[1].imagePath !== 'images/s001-2.png') {
  throw new Error('segment 1 shot 2 is not images/s001-2.png')
}
if (!(await stat(join(ROOT, seg.shots[1].imagePath))).size) {
  throw new Error('new s001-2 image missing')
}

const partDir = join(dirs.work, 'seg-001')
const oldParts = (await readdir(partDir))
  .filter(name => /^part-2-\d+\.mp4$/.test(name))
  .sort((a, b) => Number(a.match(/-(\d+)\.mp4$/)[1]) - Number(b.match(/-(\d+)\.mp4$/)[1]))
if (!oldParts.length) throw new Error('no old part-2 clips in work/seg-001')

const newParts = []
for (let i = 0; i < oldParts.length; i += 1) {
  const src = join(partDir, oldParts[i])
  const secs = await probeDuration(src)
  const frames = Math.max(2, Math.round(secs * FPS))
  const out = join(partDir, `part-2-new-${i + 1}.mp4`)
  await renderShotClip({
    image: join(ROOT, 'images/s001-2.png'),
    output: out,
    frames,
    width: settings.width,
    height: settings.height,
    kenBurns: settings.kenBurns !== false,
    motion: 'auto',
    motionSeed: 20 + i,
    grade: settings.grade || 'none',
  })
  newParts.push(out)
  console.log(`rendered ${out} (${frames} frames)`)
}

const silent = join(partDir, 'silent-new.mp4')
await concatShots(newParts, partDir, silent, { forceReencode: true })
const shot1 = join(dirs.work, 'shot-001-new.mp4')
await muxSegmentAudio({
  video: silent,
  audio: join(ROOT, seg.audioPath),
  output: shot1,
  seconds: seg.audioSecs,
})
console.log(`new segment 1: ${shot1}`)

const cover = join(dirs.work, 'cover-clip.mp4')
const rest = []
for (let n = 2; n <= item.segments.length; n += 1) {
  rest.push(join(dirs.work, `shot-${String(n).padStart(3, '0')}.mp4`))
}
const plain = join(dirs.work, 'plain-new.mp4')
await concatShots([cover, shot1, ...rest], dirs.work, plain, { forceReencode: false })
console.log(`new plain: ${plain}`)

const burned = join(dirs.renders, 'video-subtitled.new.mp4')
await burnSubtitles(plain, join(dirs.renders, 'video.ass'), burned)
console.log(`burned: ${burned}`)

const mixed = join(dirs.renders, 'video-bgm.new.mp4')
const burnedSecs = await probeDuration(burned)
await mixBackgroundMusic(burned, mixed, {
  file: BGM,
  volume: settings.bgmVolume ?? 0.14,
  duck: settings.bgmDuck !== false,
  duration: burnedSecs,
})
console.log(`mixed: ${mixed}`)

const normalized = join(dirs.renders, 'video-normalized.new.mp4')
const mixedSecs = await probeDuration(mixed)
await normalizeLoudness(mixed, normalized, { duration: mixedSecs })
console.log(`normalized: ${normalized}`)

// Backup the current deliverables, then swap in the new ones.
await copyFile(join(dirs.renders, 'video-normalized.mp4'), join(dirs.renders, 'video-normalized.prev.mp4'))
await copyFile(join(dirs.renders, 'video.mp4'), join(dirs.renders, 'video.prev.mp4'))
await copyFile(shot1, join(dirs.work, 'shot-001.mp4'))
await copyFile(plain, join(dirs.renders, 'video.mp4'))
await copyFile(burned, join(dirs.renders, 'video-subtitled.mp4'))
await copyFile(mixed, join(dirs.renders, 'video-bgm.mp4'))
await rename(normalized, join(dirs.renders, 'video-normalized.mp4'))

const secs = await probeDuration(join(dirs.renders, 'video-normalized.mp4'))
await store.mutate(draft => {
  const target = draft.items.find(row => row.id === ITEM)
  target.render = {
    ...(target.render ?? {}),
    path: 'renders/video-normalized.mp4',
    secs,
    srtPath: 'renders/video.srt',
    cleanPath: 'renders/video.mp4',
    at: new Date().toISOString(),
  }
  target.updatedAt = new Date().toISOString()
  return null
})
console.log(`done: ${secs.toFixed(2)}s`)
