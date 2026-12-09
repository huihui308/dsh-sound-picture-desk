// Add year / step badges to selected stills for the 鹤岗 video.
// Usage: node scripts/hg-badges.mjs            # apply to project images (backs up)
//        node scripts/hg-badges.mjs --dry      # write test outputs to /tmp/opencode/hg-badges
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

const ROOT = '/mnt/sdb1/agent/dsh-home/sound-picture-desk/projects/bk_54f51bed60f5'
const OUT = '/tmp/opencode/hg-badges'
const STAMP = process.env.HG_STAMP || '20261208-122718'
const FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
const dry = process.argv.includes('--dry')
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7).split(',').filter(Boolean) ?? []

const badges = [
  ['s013-10', '1990.12', '为夺第一支枪，杀害一名民警'],
  ['s013-11', '1991.01', '持枪抢劫储蓄所，未遂'],
  ['s013-13', '1992.12', '抢走另一煤矿 18 万元'],
  ['s013-14', '1994.09', '密谋南山矿，绘制地图'],
  ['s013-16', '1995.01.28', '南山矿案发'],
  ['s015-5', '第一步', '确认 11 号不是失踪矿工'],
  ['s015-6', '第二步', '认定 11 号是劫匪'],
  ['s015-7', '第三步', '用左上臂文身认出是谁'],
  ['s015-8', '第四步', '顺身份反向锁定同伙'],
  ['s015-17', '2026', '现代刑事技术'],
]

function run(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', d => { err += d })
    p.on('close', code => code === 0 ? resolve() : reject(new Error(err.slice(-2000))))
  })
}

await mkdir(OUT, { recursive: true })
const selected = only.length ? badges.filter(([id]) => only.includes(id)) : badges
for (const [id, title, sub] of selected) {
  const input = join(ROOT, 'images', `${id}.png`)
  const titleFile = join(OUT, `${id}.title.txt`)
  const subFile = join(OUT, `${id}.sub.txt`)
  const output = dry ? join(OUT, `${id}.png`) : join(OUT, `${id}.badge.png`)
  await writeFile(titleFile, title)
  await writeFile(subFile, sub)
  if (!dry) {
    const bak = join(ROOT, 'images', `_backup-${STAMP}`, `${id}.png`)
    await copyFile(input, bak)
  }
  const vf = [
    `drawtext=fontfile=${FONT}:textfile=${titleFile}:fontcolor=#e8c98a:fontsize=78:x=86:y=86:box=1:boxcolor=black@0.55:boxborderw=16`,
    `drawtext=fontfile=${FONT}:textfile=${subFile}:fontcolor=#f2ede3:fontsize=38:x=90:y=198:box=1:boxcolor=black@0.45:boxborderw=12`,
  ].join(',')
  await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-vf', vf, '-frames:v', '1', '-update', '1', output])
  if (!dry) await copyFile(output, input)
  console.log(`${dry ? 'dry' : 'applied'} ${id} ${title} / ${sub}`)
}
