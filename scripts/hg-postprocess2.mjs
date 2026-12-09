#!/usr/bin/env node
/** 第二轮后处理：把“活人肩膀/腋窝”裁成只剩手臂中段，并重裁两个劫匪镜头。 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const CAND = '/tmp/opencode/hg-candidates'
const W = 2048
const H = 1152
const GRADE = 'eq=saturation=0.55:contrast=1.06:brightness=-0.035:gamma=0.95,colorbalance=rs=-0.05:gs=-0.01:bs=0.10:rm=-0.04:gm=-0.01:bm=0.06'

function run(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
}
function backup(id) {
  const src = join(CAND, `${id}.png`)
  const dst = join(CAND, `${id}-orig2.png`)
  if (!existsSync(dst)) copyFileSync(src, dst)
}
function crop(id, x, y, w, h, grade = false) {
  backup(id)
  const src = join(CAND, `${id}.png`)
  const tmp = join(CAND, `${id}-crop2.png`)
  const vf = [`crop=${w}:${h}:${x}:${y}`, `scale=${W}:${H}:flags=lanczos`, ...(grade ? [GRADE] : [])].join(',')
  run(['-i', src, '-vf', vf, '-frames:v', '1', tmp])
  copyFileSync(tmp, src)
  console.log(`crop2 ${id} -> ${w}x${h}+${x}+${y}${grade ? ' +grade' : ''}`)
}

crop('s007-2', 650, 160, 1000, 562, true)
crop('s013-3', 300, 100, 1200, 675, true)
crop('s007-16', 700, 220, 1000, 562, false)
// 从第一轮裁切前的原候选重裁，避免二次裁切累积
for (const [id, x, y, w, h] of [
  ['s013-13', 500, 420, 1400, 787],
  ['s013-16', 250, 140, 1548, 870],
]) {
  const src = join(CAND, `${id}-orig.png`)
  const dst = join(CAND, `${id}.png`)
  const tmp = join(CAND, `${id}-crop2.png`)
  run(['-i', src, '-vf', `crop=${w}:${h}:${x}:${y},scale=${W}:${H}:flags=lanczos`, '-frames:v', '1', tmp])
  copyFileSync(tmp, dst)
  console.log(`crop2 ${id} -> ${w}x${h}+${x}+${y}`)
}
console.log('done')
