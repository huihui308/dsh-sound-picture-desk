// One-off surgical image replacement for the 鹤岗 video.
// Usage:
//   node scripts/hg-regen.mjs --only=s007-4          # candidate only
//   node scripts/hg-regen.mjs --only=s007-4 --apply  # write into project + state
//   node scripts/hg-regen.mjs --apply                # all jobs
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'
import { generateImage } from '../src/images.js'
import { jobs } from './hg-jobs.mjs'

const ITEM = 'bk_54f51bed60f5'
const ROOT = '/mnt/sdb1/agent/dsh-home/sound-picture-desk/projects/bk_54f51bed60f5'
const CAND = '/tmp/opencode/hg-candidates'
const STAMP = process.env.HG_STAMP || '20261208-122718'

const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7)
const apply = process.argv.includes('--apply')

const store = new Store()
const state = await store.read()
const item = state.items.find(row => row.id === ITEM)
if (!item) throw new Error('project not found')
const settings = { ...state.settings, ...(item.settings ?? {}), language: 'zh' }
const secrets = await store.readSecrets()
await mkdir(CAND, { recursive: true })

const picked = only ? jobs.filter(job => job.id === only) : jobs
if (!picked.length) throw new Error(`no job matches ${only}`)

for (const job of picked) {
  const outName = job.out || `images/${job.id}.png`
  const outAbs = join(ROOT, outName)
  const old = await stat(outAbs).catch(() => null)
  if (apply && old) {
    const bakDir = join(ROOT, 'images', `_backup-${STAMP}`)
    await mkdir(bakDir, { recursive: true })
    await copyFile(outAbs, join(bakDir, `${job.id}.png`))
  }
  const refs = (job.refs ?? []).map(path => path.startsWith('/') ? path : join(ROOT, path))
  const t0 = Date.now()
  console.log(`generating ${job.id}...`)
  const raw = await generateImage({
    ...settings,
    visualStyle: job.visualStyle || settings.visualStyle,
    character: job.character ?? '',
    appearance: job.appearance ?? '',
    styleRef: '',
    styleSheet: false,
  }, secrets, {
    content: job.prompt,
    width: 2048,
    height: 1152,
    references: refs,
  })
  const candPath = join(CAND, `${job.id}.png`)
  await writeFile(candPath, raw)
  console.log(`${job.id} -> ${candPath} (${((Date.now() - t0) / 1000).toFixed(1)}s, ${raw.length} bytes)`)
  if (apply) {
    await writeFile(outAbs, raw)
    await store.mutate(draft => {
      const item2 = draft.items.find(row => row.id === ITEM)
      const seg = item2.segments.find(row => row.shots?.some(shot => shot.imagePath === outName))
      const shot = seg?.shots?.find(row => row.imagePath === outName)
      if (shot) {
        shot.imageAt = Date.now()
        shot.lastPrompt = String(job.prompt).slice(0, 800)
        shot.error = null
      }
      if (seg && seg.shots?.[0]?.imagePath === outName) {
        seg.imageAt = Date.now()
      }
      item2.updatedAt = new Date().toISOString()
      return null
    })
    console.log(`applied ${outName}`)
  }
}
