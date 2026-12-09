#!/usr/bin/env node
// P0 修复后的重配音/重渲染：
// - 有段落缺 audioPath 的项目先补配（中文片被冷开场覆盖的第一章）；
// - 两个项目重新合成，让字幕断行、章节 0:00、音频文件名修复生效。
// 用法：node scripts/repair-p0-render.js [--voice-only] [项目id或标题片段]
import { Store } from '../src/store.js'
import { startRender, startVoice } from '../src/host.js'
import { taskOf } from '../src/jobs.js'

const args = process.argv.slice(2)
const voiceOnly = args.includes('--voice-only')
const filters = args.filter(value => !value.startsWith('--'))
const store = new Store()

function match(item) {
  if (!filters.length) return true
  return filters.some(value => item.id === value || String(item.title ?? '').includes(value))
}

async function wait(task, label) {
  const timer = setInterval(() => {
    const where = task.total ? `${task.done}/${task.total}` : `${task.done}`
    console.log(`[${label}] ${where} ${task.message || ''}`)
  }, 15_000)
  timer.unref?.()
  try {
    return await task.promise
  } finally {
    clearInterval(timer)
  }
}

function assertOk(result, label) {
  if (result?.ok) return
  const reason = result?.error || (result?.stopped ? '已停止' : '未知错误')
  throw new Error(`${label}失败：${reason}`)
}

const state = await store.read()
const items = (state.items ?? []).filter(item => !item.deletedAt && match(item))
if (!items.length) throw new Error('没有匹配的项目')

for (const item of items) {
  const missing = (item.segments ?? []).filter(seg => !seg.audioPath)
  if (missing.length) {
    const secrets = await store.readSecrets()
    console.log(`\n=== ${item.id} ${item.title}：补配 ${missing.length} 段 ===`)
    for (const seg of missing) console.log(`  seg${seg.idx} ${String(seg.chapter ?? '').slice(0, 30)}`)
    const task = await startVoice(store, secrets, item.id, missing.map(seg => seg.id))
    assertOk(await wait(task, `${item.id} 配音`), '配音')
  }
  if (voiceOnly) continue

  console.log(`\n=== ${item.id} ${item.title}：重新合成 ===`)
  const task = await startRender(store, item.id)
  assertOk(await wait(task, `${item.id} 合成`), '合成')
}

console.log('\n全部完成。')
