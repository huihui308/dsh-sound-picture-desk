#!/usr/bin/env node
// 强制重配一个项目的所有段（例如改了 TTS 文本规范化后）。
// 用法：node scripts/revoice-all.js <项目id>
import { Store } from '../src/store.js'
import { startVoice } from '../src/host.js'

const id = String(process.argv[2] ?? '').trim()
if (!id) throw new Error('用法：node scripts/revoice-all.js <项目id>')
const store = new Store()
const state = await store.read()
const item = state.items.find(row => row.id === id)
if (!item) throw new Error('找不到项目')
const ids = item.segments.map(seg => seg.id)
if (!ids.length) throw new Error('项目还没有分段')
const secrets = await store.readSecrets()

const task = await startVoice(store, secrets, id, ids)
const timer = setInterval(() => {
  console.log(`[配音] ${task.done}/${task.total} ${task.message || ''}`)
}, 15_000)
timer.unref?.()
const result = await task.promise
clearInterval(timer)
if (!result?.ok) throw new Error(result?.error || (result?.stopped ? '已停止' : '配音失败'))

const after = await store.read()
const target = after.items.find(row => row.id === id)
const secs = (target?.segments ?? []).reduce((sum, seg) => sum + (Number(seg.audioSecs) || 0), 0)
console.log(`配音完成：${ids.length} 段，总音频 ${secs.toFixed(1)}s`)
