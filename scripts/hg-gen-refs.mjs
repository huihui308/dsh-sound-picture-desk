// One-off: generate the two visual anchors for the 鹤岗 video fix.
import { mkdir, writeFile } from 'node:fs/promises'
import { Store } from '../src/store.js'
import { generateImage } from '../src/images.js'

const ITEM = 'bk_54f51bed60f5'
const OUT = '/tmp/opencode/hg-refs'

const store = new Store()
const state = await store.read()
const item = state.items.find(row => row.id === ITEM)
if (!item) throw new Error('project not found')
const settings = { ...state.settings, ...(item.settings ?? {}), language: 'zh' }
const secrets = await store.readSecrets()
await mkdir(OUT, { recursive: true })

const base = {
  ...settings,
  character: '',
  appearance: '',
  styleRef: '',
  styleSheet: false,
  visualStyle: 'cinematic',
}

const tattoo = `Frame: 微距特写，100mm，平机位，整块文身占画面约五分之四
Subject: 一块成年男性左上臂的皮肤，皮肤苍白偏灰、毛孔与细纹清晰；皮肤上有一处老式手针文身，褪成蓝黑色：一朵简化的五瓣花，花瓣圆钝，花心下有一个很小的锚，线条略粗、边缘轻微晕开，像九十年代中国监狱里留下的旧文身；画面里没有脸、没有人、没有手、没有文字、没有血
Environment: 冷白色的尸检台布景，背景完全虚化
Foreground: 无
Light: 顶部冷白无影灯，侧向低角度补光，皮肤有细微高光，文身线条清晰可辨

Reference plate：这是一张文身设定参考图，不是成片镜头；图案必须完整、干净、可复用。`

const type54 = `Frame: 侧面产品图，100mm，平机位，手枪占画面约五分之四
Subject: 一支1950年代中国五四式手枪（托卡列夫 TT-33 形制），全枪黑色发暗，枪口朝左；单排握把、圆形击锤、套筒后端有防滑纹，套筒侧面没有贝雷塔式保险杆，扳机护圈为圆形；枪身棱角磨出灰白，握把有旧木纹
Environment: 中性深灰背景，无文字、无徽章、无手
Foreground: 无
Light: 左上方柔光箱，枪身棱线有细长高光，暗部保留金属磨损

Reference plate：这是一张枪械设定参考图，不是成片镜头；形制必须准确，不能画成贝雷塔 92。`

const jobs = [
  ['tattoo.png', tattoo],
  ['type54.png', type54],
]

for (const [name, content] of jobs) {
  const t0 = Date.now()
  console.log(`generating ${name}...`)
  const raw = await generateImage(base, secrets, {
    content,
    width: 2048,
    height: 1152,
  })
  await writeFile(`${OUT}/${name}`, raw)
  console.log(`${name} done in ${((Date.now() - t0) / 1000).toFixed(1)}s, ${raw.length} bytes`)
}
