#!/usr/bin/env node
// 修复老项目/派生项目的章节标：segments[].chapter 丢了或标错时，按旁白文本重新对齐。
// 用法：
//   node scripts/repair-chapters.js                 # 修全部长解说
//   node scripts/repair-chapters.js bk_xxx 阿里     # 按项目 id 或标题片段修
import { Store } from '../src/store.js'
import { repairSegmentChapters } from '../src/chapters.js'

const filters = process.argv.slice(2).filter(Boolean)
const store = new Store()

function match(item) {
  if (!filters.length) return true
  return filters.some(value => item.id === value || String(item.title ?? '').includes(value))
}

const { result: changes } = await store.mutate(draft => {
  const rows = []
  for (const item of draft.items ?? []) {
    if (!match(item)) continue
    const result = repairSegmentChapters(item)
    if (!result.changed) continue
    item.segments = result.segments
    // 派生项目的 shotPlan 也按图片对回章节，后面重写稿/体检才不会又回到第 1 章
    const chapterByImage = new Map()
    for (const seg of item.segments) {
      for (const shot of seg.shots ?? []) {
        if (shot.imagePath) chapterByImage.set(shot.imagePath, seg.chapter)
      }
      if (seg.imagePath) chapterByImage.set(seg.imagePath, seg.chapter)
    }
    const chapterIndex = new Map((item.outline?.chapters ?? []).map((row, index) => [row.title, index]))
    const coldTitle = String(item.outline?.coldOpen?.title ?? '')
    for (const row of item.shotPlan ?? []) {
      const chapter = chapterByImage.get(row.imagePath)
      if (!chapter) continue
      row.chapter = chapter
      row.chapterIdx = chapter === coldTitle ? -1 : (chapterIndex.get(chapter) ?? row.chapterIdx ?? 0)
    }
    item.updatedAt = new Date().toISOString()
    item.log = Array.isArray(item.log) ? item.log : []
    item.log.push({ at: new Date().toISOString(), text: `修复章节标：${result.changed} 段` })
    rows.push({ id: item.id, title: item.title, changed: result.changed })
  }
  return rows
})

if (!changes.length) {
  console.log('没有需要修复章节的项目。')
} else {
  for (const row of changes) console.log(`${row.id}  ${row.title}  ${row.changed} 段`)
}
