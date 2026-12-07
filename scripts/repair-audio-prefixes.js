#!/usr/bin/env node
// 补冷开场后段落 idx 整体后移，旧配音仍按 idx 命名就会覆盖第一章的 s001.mp3。
// 本脚本修已有项目：
// - 冷开场段改用 audio/cold.mp3，并把已经写进 s001 的音频迁移过去；
// - 同一 audioPath 被冷开场和正片段共用时，正片段音频已被覆盖，清空等待重配；
// - audioPath 指向的文件不存在时清空，避免成片用旧时长硬垫出静音。
// 用法：node scripts/repair-audio-prefixes.js [项目id或标题片段]
import { access, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'

const filters = process.argv.slice(2).filter(Boolean)
const store = new Store()
const exists = file => access(file).then(() => true, () => false)
const isCold = seg => String(seg?.imagePrefix ?? '').trim() === 'cold'
  || String(seg?.audioPrefix ?? '').trim() === 'cold'

function match(item) {
  if (!filters.length) return true
  return filters.some(value => item.id === value || String(item.title ?? '').includes(value))
}

/** 把一段音频从旧名迁到 audio/cold.mp3；目标已存在时不覆盖，返回是否采用目标。 */
async function moveToCold(base, rel) {
  const from = join(base, rel)
  const to = join(base, 'audio/cold.mp3')
  if (rel === 'audio/cold.mp3') return (await exists(to)) ? true : false
  if (!(await exists(from))) return (await exists(to))
  if (await exists(to)) return true
  await rename(from, to)
  return true
}

const { result: changes } = await store.mutate(async draft => {
  const rows = []
  for (const item of draft.items ?? []) {
    if (!match(item)) continue
    const segments = item.segments ?? []
    if (!segments.length) continue
    const base = store.itemDir(item.id)

    // 1) 同一条 audioPath 被多段共用：冷开场迁移到 cold.mp3，其余段清空等待重配
    const byPath = new Map()
    for (const seg of segments) {
      const rel = String(seg.audioPath ?? '').trim()
      if (!rel) continue
      if (!byPath.has(rel)) byPath.set(rel, [])
      byPath.get(rel).push(seg)
    }
    let moved = 0
    let cleared = 0
    for (const [rel, group] of byPath) {
      if (group.length < 2) continue
      const cold = group.find(isCold)
      if (!cold) continue
      if (await moveToCold(base, rel)) {
        cold.audioPath = 'audio/cold.mp3'
        cold.audioPrefix = 'cold'
        cold.imagePrefix = cold.imagePrefix || 'cold'
        moved += 1
      }
      for (const seg of group) {
        if (seg === cold) continue
        // 冷开场把这一段音频覆盖了；保留空位，重配时按 imagePrefix 写回原来的 s00N
        seg.audioPath = null
        seg.audioSecs = 0
        cleared += 1
      }
    }

    // 2) 没有撞名的旧冷开场段也迁到 cold.mp3，后续重配才不会再占用正片文件名
    for (const seg of segments) {
      if (!isCold(seg)) continue
      const rel = String(seg.audioPath ?? '').trim()
      if (!rel || rel === 'audio/cold.mp3') {
        seg.audioPrefix = 'cold'
        seg.imagePrefix = seg.imagePrefix || 'cold'
        continue
      }
      if (await moveToCold(base, rel)) {
        seg.audioPath = 'audio/cold.mp3'
        seg.audioPrefix = 'cold'
        seg.imagePrefix = seg.imagePrefix || 'cold'
        moved += 1
      } else {
        seg.audioPath = null
        seg.audioSecs = 0
        cleared += 1
      }
    }

    // 3) 音频文件已经丢了的段：清空，别让成片拿旧 audioSecs 垫静音
    for (const seg of segments) {
      const rel = String(seg.audioPath ?? '').trim()
      if (!rel) continue
      if (!(await exists(join(base, rel)))) {
        seg.audioPath = null
        seg.audioSecs = 0
        cleared += 1
      }
    }

    if (!moved && !cleared) continue
    item.render = null
    item.updatedAt = new Date().toISOString()
    item.log = Array.isArray(item.log) ? item.log : []
    item.log.push({
      at: new Date().toISOString(),
      text: `修复音频命名：冷开场迁移 ${moved} 段，待重配 ${cleared} 段`,
    })
    rows.push({ id: item.id, title: item.title, moved, cleared })
  }
  return rows
})

if (!changes.length) console.log('没有需要修复音频命名的项目。')
for (const row of changes) {
  console.log(`${row.id}  ${row.title}  冷开场迁移 ${row.moved} 段，待重配 ${row.cleared} 段`)
  for (const seg of (await store.read()).items.find(item => item.id === row.id)?.segments ?? []) {
    if (!seg.audioPath) console.log(`  待重配：seg${seg.idx} ${String(seg.chapter ?? '').slice(0, 24)}`)
  }
}
