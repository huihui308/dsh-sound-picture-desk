import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { renderYouTubeCover } from '../src/covers.js'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
const FFPROBE = process.env.PICTURE_DESK_FFPROBE || process.env.STORY_DESK_FFPROBE || 'ffprobe'

function run(bin, args) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 16 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(String(stderr || err.message).slice(-500)))
      else resolve({ stdout, stderr })
    })
  })
}

async function hasTool(bin) {
  try {
    await run(bin, ['-version'])
    return true
  } catch {
    return false
  }
}

test('YouTube 封面三种排版都输出 1280×720 且画面不同', { timeout: 120_000 }, async t => {
  if (!(await hasTool(FFMPEG)) || !(await hasTool(FFPROBE))) {
    return t.skip('本机没有 ffmpeg/ffprobe，跳过封面真机回归')
  }
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-cover-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const source = join(dir, 'source.png')
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=1',
    '-frames:v', '1', source,
  ])

  const hashes = []
  for (const style of ['right', 'left', 'top']) {
    const output = join(dir, `${style}.png`)
    await renderYouTubeCover({
      source,
      output,
      workDir: dir,
      copy: {
        headline: 'ALIBABA',
        subline: '1999 → 2026',
        badge: '27 YEARS',
      },
      style,
    })
    const probe = await run(FFPROBE, [
      '-v', 'error',
      '-show_entries', 'stream=width,height',
      '-of', 'csv=s=x:p=0',
      output,
    ])
    assert.equal(probe.stdout.trim(), '1280x720')
    hashes.push(createHash('sha256').update(await readFile(output)).digest('hex'))
  }
  assert.equal(new Set(hashes).size, 3)
})
