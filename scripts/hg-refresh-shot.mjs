// Replace one shot in an already-rendered cut, then rebuild the final cut.
// Avoids re-rendering all 160 stills after a single image change.
// Usage: PICTURE_DESK_ENCODER=cpu node scripts/hg-refresh-shot.mjs --seg=13 --shot=9
import { copyFile, readdir, rename, stat } from 'node:fs/promises'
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
const segIndex = Number(process.argv.find(arg => arg.startsWith('--seg='))?.slice(6) || 13)
const shotIndex = Number(process.argv.find(arg => arg.startsWith('--shot='))?.slice(7) || 9)
if (!Number.isInteger(segIndex) || !Number.isInteger(shotIndex) || segIndex < 1 || shotIndex < 1) {
  throw new Error('usage: node scripts/hg-refresh-shot.mjs --seg=13 --shot=9')
}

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

const seg = item.segments[segIndex - 1]
const shot = seg?.shots?.[shotIndex - 1]
if (!seg || !shot) throw new Error(`segment ${segIndex} shot ${shotIndex} not found`)
const imageRel = shot.imagePath
if (!imageRel) throw new Error(`segment ${segIndex} shot ${shotIndex} has no imagePath`)
const imageAbs = join(ROOT, imageRel)
if (!(await stat(imageAbs)).size) throw new Error(`image missing: ${imageRel}`)

const pad3 = String(segIndex).padStart(3, '0')
const partDir = join(dirs.work, `seg-${pad3}`)
const oldParts = (await readdir(partDir))
  .filter(name => new RegExp(`^part-${shotIndex}-\\d+\\.mp4$`).test(name))
  .sort((a, b) => Number(a.match(/-(\d+)\.mp4$/)[1]) - Number(b.match(/-(\d+)\.mp4$/)[1]))
if (!oldParts.length) throw new Error(`no old part-${shotIndex} clips in ${partDir}`)

const newParts = []
for (let i = 0; i < oldParts.length; i += 1) {
  const src = join(partDir, oldParts[i])
  const secs = await probeDuration(src)
  const frames = Math.max(2, Math.round(secs * FPS))
  const out = join(partDir, `part-${shotIndex}-new-${i + 1}.mp4`)
  await renderShotClip({
    image: imageAbs,
    output: out,
    frames,
    width: settings.width,
    height: settings.height,
    kenBurns: settings.kenBurns !== false,
    motion: 'auto',
    motionSeed: segIndex * 100 + shotIndex * 10 + i,
    grade: settings.grade || 'none',
  })
  newParts.push(out)
  console.log(`rendered ${out} (${frames} frames)`)
}

// 拼回整段：第 shotIndex 镜用新 part，其余镜头沿用原 part。
// 不能只拼新镜头，否则整段会只剩这一张图。
const allParts = []
const partNames = await readdir(partDir)
const sortParts = list => list.sort((a, b) => Number(a.match(/-(\d+)\.mp4$/)[1]) - Number(b.match(/-(\d+)\.mp4$/)[1]))
const oldPartsFor = n => sortParts(partNames.filter(name => new RegExp(`^part-${n}-\\d+\\.mp4$`).test(name)))
const replacementPartsFor = n => sortParts(partNames.filter(name => new RegExp(`^part-${n}-new-\\d+\\.mp4$`).test(name)))
for (let n = 1; n <= seg.shots.length; n += 1) {
  if (n === shotIndex) {
    allParts.push(...newParts)
    continue
  }
  // 之前替换过的镜头优先用 part-<n>-new-*.mp4，避免第二次替换时把上一次的修复覆盖回旧图。
  const priorNew = replacementPartsFor(n)
  const parts = priorNew.length ? priorNew : oldPartsFor(n)
  if (!parts.length) throw new Error(`missing old parts for segment ${segIndex} shot ${n}`)
  allParts.push(...parts.map(name => join(partDir, name)))
}
const silent = join(partDir, `silent-${pad3}-new.mp4`)
await concatShots(allParts, partDir, silent, { forceReencode: true })
const shotFile = join(dirs.work, `shot-${pad3}-new.mp4`)
await muxSegmentAudio({
  video: silent,
  audio: join(ROOT, seg.audioPath),
  output: shotFile,
  seconds: seg.audioSecs,
})
console.log(`new segment ${segIndex}: ${shotFile}`)

const cover = join(dirs.work, 'cover-clip.mp4')
const sequence = [cover]
for (let n = 1; n <= item.segments.length; n += 1) {
  const p = n === segIndex ? shotFile : join(dirs.work, `shot-${String(n).padStart(3, '0')}.mp4`)
  if (!(await stat(p)).size) throw new Error(`missing segment clip: ${p}`)
  sequence.push(p)
}
const plain = join(dirs.work, 'plain-new.mp4')
await concatShots(sequence, dirs.work, plain, { forceReencode: false })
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

// Backup current deliverables, then swap in the new ones.
await copyFile(join(dirs.renders, 'video-normalized.mp4'), join(dirs.renders, 'video-normalized.prev.mp4'))
await copyFile(join(dirs.renders, 'video.mp4'), join(dirs.renders, 'video.prev.mp4'))
await copyFile(shotFile, join(dirs.work, `shot-${pad3}.mp4`))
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
