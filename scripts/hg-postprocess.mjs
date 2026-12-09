#!/usr/bin/env node
/**
 * 鹤岗项目的图片后处理：
 * - s015-3：重做一张干净的“报纸头版”判决报道，替换 AI 伪字判决书
 * - s007-13：裁掉左侧 AI 伪字标语
 * - s013-13 / s013-16：裁掉头部与红领章，保留钱袋/井口/手
 * - s007-16：冷灰调色
 *
 * 只改 /tmp/opencode/hg-candidates/ 里的候选，不动项目原图。
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const CAND = '/tmp/opencode/hg-candidates'
const FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
const W = 2048
const H = 1152

function run(args) {
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
}

function backup(id) {
  const src = join(CAND, `${id}.png`)
  const dst = join(CAND, `${id}-orig.png`)
  if (!existsSync(dst)) copyFileSync(src, dst)
}

function crop(id, x, y, w, h) {
  backup(id)
  const src = join(CAND, `${id}.png`)
  const tmp = join(CAND, `${id}-crop.png`)
  run(['-i', src, '-vf', `crop=${w}:${h}:${x}:${y},scale=${W}:${H}:flags=lanczos`, '-frames:v', '1', tmp])
  copyFileSync(tmp, src)
  console.log(`crop ${id} -> ${w}x${h}+${x}+${y}`)
}

function grade(id) {
  backup(id)
  const src = join(CAND, `${id}.png`)
  const tmp = join(CAND, `${id}-grade.png`)
  const vf = 'eq=saturation=0.55:contrast=1.06:brightness=-0.035:gamma=0.95,colorbalance=rs=-0.05:gs=-0.01:bs=0.10:rm=-0.04:gm=-0.01:bm=0.06'
  run(['-i', src, '-vf', vf, '-frames:v', '1', tmp])
  copyFileSync(tmp, src)
  console.log(`grade ${id}`)
}

function newspaper() {
  const id = 's015-3'
  backup(id)
  const out = join(CAND, `${id}.png`)
  const f = []
  // 桌面与纸张
  f.push(`drawbox=x=0:y=0:w=${W}:h=${H}:color=0x171412:t=fill`)
  f.push(`drawbox=x=205:y=105:w=1650:h=955:color=black@0.55:t=fill`)
  f.push(`drawbox=x=175:y=75:w=1650:h=955:color=0xd8c8a4:t=fill`)
  f.push(`drawbox=x=175:y=75:w=1650:h=955:color=0x8a7a5c:t=3`)
  // 报头
  f.push(`drawtext=fontfile=${FONT}:text='黑龙江日报':x=225:y=100:fontsize=64:fontcolor=0x1b1916:borderw=1:bordercolor=0x1b1916`)
  f.push(`drawtext=fontfile=${FONT}:text='1995年3月12日  星期日':x=1330:y=125:fontsize=27:fontcolor=0x3b352b`)
  f.push(`drawbox=x=225:y=195:w=1545:h=4:color=0x1b1916:t=fill`)
  // 头条
  f.push(`drawtext=fontfile=${FONT}:text='南山矿特大抢劫杀人案':x=225:y=235:fontsize=82:fontcolor=0x151310:borderw=2:bordercolor=0x151310`)
  f.push(`drawtext=fontfile=${FONT}:text='三名主犯昨日被执行死刑':x=225:y=345:fontsize=82:fontcolor=0x151310:borderw=2:bordercolor=0x151310`)
  // 副题
  f.push(`drawtext=fontfile=${FONT}:text='孙海波、闫文宇、田原、田宇':x=225:y=465:fontsize=40:fontcolor=0x2a251f`)
  f.push(`drawtext=fontfile=${FONT}:text='经最高人民法院核准  1995年3月11日执行':x=225:y=525:fontsize=32:fontcolor=0x4a4338`)
  f.push(`drawbox=x=225:y=585:w=1545:h=2:color=0x4a4338:t=fill`)
  // 正文
  f.push(`drawtext=fontfile=${FONT}:text='本报讯  3月11日，鹤岗市中级人民法院依法对':x=225:y=612:fontsize=30:fontcolor=0x2a251f`)
  f.push(`drawtext=fontfile=${FONT}:text='“1·28”南山矿特大抢劫杀人案三名主犯':x=225:y=660:fontsize=30:fontcolor=0x2a251f`)
  f.push(`drawtext=fontfile=${FONT}:text='执行死刑。':x=225:y=708:fontsize=30:fontcolor=0x2a251f`)
  f.push(`drawtext=fontfile=${FONT}:text='（本报记者  鹤岗报道）':x=225:y=756:fontsize=26:fontcolor=0x5a5144`)
  // 三栏灰色正文条，模拟报纸版面
  const cols = [225, 745, 1265]
  for (const x of cols) {
    for (let i = 0; i < 7; i++) {
      const y = 820 + i * 22
      const w = i === 6 ? 360 : 470
      f.push(`drawbox=x=${x}:y=${y}:w=${w}:h=7:color=0x6b6252@0.55:t=fill`)
    }
  }
  // 纸张质感与暗角
  f.push('noise=alls=5:allf=t')
  f.push('vignette=PI/5')
  run(['-f', 'lavfi', '-i', `color=c=0x171412:s=${W}x${H}`, '-vf', f.join(','), '-frames:v', '1', out])
  console.log(`newspaper ${id}`)
}

mkdirSync(CAND, { recursive: true })
newspaper()
crop('s007-13', 250, 0, 1798, 1152)
crop('s013-13', 350, 280, 1500, 844)
crop('s013-16', 300, 300, 1500, 844)
grade('s007-16')
console.log('done')
