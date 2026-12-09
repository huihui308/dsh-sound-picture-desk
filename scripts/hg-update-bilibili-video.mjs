// Replace the video inside an already-built Bilibili package and refresh hashes.
// Usage: node scripts/hg-update-bilibili-video.mjs 20261208-150404
import { copyFile, readFile, stat, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { probeDuration } from '../src/render.js'

const ITEM = 'bk_54f51bed60f5'
const ROOT = '/mnt/sdb1/agent/dsh-home/sound-picture-desk/projects/bk_54f51bed60f5'
const stamp = process.argv[2]
if (!stamp) throw new Error('usage: node scripts/hg-update-bilibili-video.mjs <stamp>')

const finalVideo = join(ROOT, 'renders', 'video-normalized.mp4')
const pkgDir = join(ROOT, 'exports', stamp)
const pkgVideo = join(pkgDir, 'bilibili', 'video.mp4')
const manifestPath = join(pkgDir, 'manifest.json')
const readmePath = join(pkgDir, 'README.md')

const sha256 = async path => createHash('sha256').update(await readFile(path)).digest('hex')
const secs = await probeDuration(finalVideo)
await copyFile(finalVideo, pkgVideo)
const bytes = (await stat(pkgVideo)).size
const hash = await sha256(pkgVideo)

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const video = manifest.files?.find(row => row.path === 'bilibili/video.mp4')
if (!video) throw new Error('manifest has no bilibili/video.mp4 entry')
video.bytes = bytes
video.sha256 = hash
manifest.project = { ...(manifest.project ?? {}), secs }
manifest.generatedAt = new Date().toISOString()

const mb = (bytes / 1024 / 1024).toFixed(1)
const mm = Math.floor(Math.round(secs) / 60)
const ss = String(Math.round(secs) % 60).padStart(2, '0')
let readme = await readFile(readmePath, 'utf8')
readme = readme.replace(/视频：\d+:\d+ · [\d.]+ MB/, `视频：${mm}:${ss} · ${mb} MB`)
await writeFile(readmePath, readme, 'utf8')
const readmeRow = manifest.files?.find(row => row.path === 'README.md')
if (readmeRow) {
  readmeRow.bytes = (await stat(readmePath)).size
  readmeRow.sha256 = await sha256(readmePath)
}

await writeFile(manifestPath, JSON.stringify(manifest, null, 2))
console.log(JSON.stringify({ stamp, bytes, sha256: hash, secs, readme: `视频：${mm}:${ss} · ${mb} MB` }, null, 2))
