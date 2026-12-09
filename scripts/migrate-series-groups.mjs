// 一次性迁移（2026-12-09）：把「题目×通道」压平存着的 7 条系列，收进 3 个系列分组。
// 系列（分组）= 一个题；通道 = 原来那条系列（自己带尺寸/语言/时长/结构）；分集 = items。
// 归属本来是对的，这里只补 groups 与 series.groupId / series.platform，不动任何项目。
import { copyFile, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dshHome, normalizeGroupRow, normalizeSeriesRow } from '../src/store.js'

const root = join(dshHome(), 'sound-picture-desk')
const file = join(root, 'state.json')
const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
const backup = `${file}.bak-${stamp}-groups`

const GROUPS = [
  {
    id: 'gr_walktoday',
    name: '走到今天',
    brief: '阿里巴巴从 1999 到今天：一个人、一个时代、182 亿。',
    motif: '一张桌子',
  },
  {
    id: 'gr_casescene',
    name: '案发之后',
    brief: '鹤岗 1·28 大案：烧掉了脸，却漏了那枚文身。',
    motif: '冷蓝雨夜、案卷桌面、红色线索笔、时钟与地图',
  },
  {
    id: 'gr_historyday',
    name: '历史里的一天',
    brief: '从抄书匠的饭碗里，看印刷术怎样重写欧洲。',
    motif: '',
  },
]

// 通道归属：seriesId → [groupId, platform]
const CHANNELS = {
  sr_3ea67b995e75: ['gr_walktoday', 'bilibili'],
  sr_7540cdb68296: ['gr_walktoday', 'youtube'],
  sr_5caff1f113db: ['gr_walktoday', 'xiaohongshu'],
  sr_df6cebb79135: ['gr_casescene', 'bilibili'],
  sr_42e6eb41ab9c: ['gr_casescene', 'youtube'],
  sr_23cce6c42800: ['gr_casescene', 'xiaohongshu'],
  sr_8d0714a05b7c: ['gr_historyday', 'bilibili'],
}

const raw = JSON.parse(await readFile(file, 'utf8'))
const now = new Date().toISOString()

await copyFile(file, backup)
raw.groups = GROUPS.map(row => normalizeGroupRow({ ...row, createdAt: now, updatedAt: now })).filter(Boolean)
let touched = 0
raw.series = (raw.series ?? []).map(row => {
  const hit = CHANNELS[row.id]
  if (!hit) return row
  touched += 1
  return { ...row, groupId: hit[0], platform: hit[1] }
})
// 迁移后统一过一遍规范化：宽度/时长/画风这些老字段顺带补齐
raw.series = raw.series.map(normalizeSeriesRow).filter(Boolean)

const tmp = `${file}.${process.pid}.tmp`
await writeFile(tmp, JSON.stringify(raw, null, 2))
await rename(tmp, file)
console.log(`已备份 ${backup}`)
console.log(`题目 ${raw.groups.length} 个，挂上的通道 ${touched} 条，系列总数 ${raw.series.length}`)
for (const g of raw.groups) {
  const list = raw.series.filter(s => s.groupId === g.id)
  console.log(`- ${g.name}: ${list.map(s => `${s.platform}/${s.id}`).join(' ')}`)
}
