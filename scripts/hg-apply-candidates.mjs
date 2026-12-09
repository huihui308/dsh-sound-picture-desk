// Apply already-generated candidates from /tmp/opencode/hg-candidates to the project.
// Unlike hg-regen.mjs --apply, this does NOT call the image model again.
// Usage:
//   node scripts/hg-apply-candidates.mjs               # apply all existing candidates
//   node scripts/hg-apply-candidates.mjs --only=s007-2 # apply one
//   node scripts/hg-apply-candidates.mjs --dry         # report only
import { copyFile, mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'
import { jobs } from './hg-jobs.mjs'

const ITEM = 'bk_54f51bed60f5'
const ROOT = '/mnt/sdb1/agent/dsh-home/sound-picture-desk/projects/bk_54f51bed60f5'
const CAND = '/tmp/opencode/hg-candidates'
const STAMP = process.env.HG_STAMP || '20261208-122718'

const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7)
const dry = process.argv.includes('--dry')
const picked = only ? jobs.filter(job => job.id === only) : jobs
if (!picked.length) throw new Error(`no job matches ${only}`)

const store = new Store()
const state = await store.read()
const item = state.items.find(row => row.id === ITEM)
if (!item) throw new Error('project not found')

const applied = []
const skipped = []
for (const job of picked) {
  const outName = job.out || `images/${job.id}.png`
  const outAbs = join(ROOT, outName)
  const candPath = join(CAND, `${job.id}.png`)
  const cand = await stat(candPath).catch(() => null)
  if (!cand?.size) {
    skipped.push(`${job.id} (no candidate)`)
    continue
  }
  const old = await stat(outAbs).catch(() => null)
  if (dry) {
    console.log(`would apply ${job.id} -> ${outName} (${cand.size} bytes)`)
    applied.push(job.id)
    continue
  }
  const bakDir = join(ROOT, 'images', `_backup-${STAMP}`)
  await mkdir(bakDir, { recursive: true })
  if (old) await copyFile(outAbs, join(bakDir, `${job.id}.png`))
  await copyFile(candPath, outAbs)
  await store.mutate(draft => {
    const item2 = draft.items.find(row => row.id === ITEM)
    const seg = item2.segments.find(row => row.shots?.some(shot => shot.imagePath === outName))
    const shot = seg?.shots?.find(row => row.imagePath === outName)
    if (shot) {
      shot.imageAt = Date.now()
      shot.lastPrompt = String(job.prompt).slice(0, 800)
      shot.error = null
    }
    if (seg && seg.shots?.[0]?.imagePath === outName) seg.imageAt = Date.now()
    item2.updatedAt = new Date().toISOString()
    return null
  })
  console.log(`applied ${job.id} -> ${outName}`)
  applied.push(job.id)
}

console.log(`\napplied ${applied.length}/${picked.length}`)
if (skipped.length) console.log(`skipped: ${skipped.join(', ')}`)
