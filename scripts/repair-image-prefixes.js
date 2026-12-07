#!/usr/bin/env node
// 补冷开场后段落序号后移，旧图路径可能和冷开场撞名。本脚本：
// - 冷开场段改成 cold-* 独立文件名（并重命名已有图）；
// - 非派生项目按段号恢复 s001/s002… 路径（原命名规则）；
// - 派生项目保留共享图路径，只处理冷开场，避免把源项目的 s001-5 拆开。
// 用法：node scripts/repair-image-prefixes.js [项目id或标题片段]
import { rename, access } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'

const filters = process.argv.slice(2).filter(Boolean)
const store = new Store()
const exists = file => access(file).then(() => true, () => false)

function match(item) {
  if (!filters.length) return true
  return filters.some(value => item.id === value || String(item.title ?? '').includes(value))
}

const { result: changes } = await store.mutate(async draft => {
  const rows = []
  for (const item of draft.items ?? []) {
    if (!match(item)) continue
    const outline = item.outline
    const coldTitle = String(outline?.coldOpen?.title ?? '').trim()
    if (!coldTitle || !item.segments?.length) continue
    const cold = item.segments[0]
    if (String(cold.chapter ?? '').trim() !== coldTitle) continue
    const dirs = store.itemDir(item.id)
    let moved = 0
    let changed = 0
    cold.imagePrefix = 'cold'
    for (const shot of cold.shots ?? []) {
      const old = String(shot.imagePath ?? '').trim()
      const num = old.match(/^images\/s001-(\d+)\.png$/)
      if (!num) continue
      const next = `images/cold-${num[1]}.png`
      const from = join(dirs, old)
      const to = join(dirs, next)
      if (await exists(from) && !(await exists(to))) {
        await rename(from, to)
        moved += 1
      }
      shot.imagePath = next
      changed += 1
    }
    if (/^images\/s001-\d+\.png$/.test(String(cold.imagePath ?? ''))) {
      const num = String(cold.imagePath).match(/s001-(\d+)\.png/)[1]
      cold.imagePath = `images/cold-${num}.png`
    }
    // 派生项目：正片图是和源项目共享的路径，不能按派生段号重排
    if (item.derivedMode !== 'sharedShots') {
      item.segments.forEach((seg, index) => {
        if (index === 0) return
        const prefix = `s${String(index).padStart(3, '0')}`
        seg.imagePrefix = prefix
        ;(seg.shots ?? []).forEach((shot, shotIndex) => {
          shot.imagePath = `images/${prefix}-${shotIndex + 1}.png`
          changed += 1
        })
        if (!(seg.shots ?? []).length) {
          seg.imagePath = `images/${prefix}.png`
          changed += 1
        } else {
          seg.imagePath = seg.shots[0].imagePath
        }
      })
    }
    item.render = null
    item.updatedAt = new Date().toISOString()
    item.log = Array.isArray(item.log) ? item.log : []
    item.log.push({ at: new Date().toISOString(), text: `修复图片命名：冷开场 ${moved} 张改 cold-*，共 ${changed} 处` })
    rows.push({ id: item.id, title: item.title, moved, changed })
  }
  return rows
})

if (!changes.length) console.log('没有需要修复图片命名的项目。')
for (const row of changes) console.log(`${row.id}  ${row.title}  冷开场改名 ${row.moved} 张，路径 ${row.changed} 处`)
