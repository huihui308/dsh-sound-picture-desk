#!/usr/bin/env node
// P1：关掉风格板参考图后重出分镜，修掉红圆/蓝方/黄三角被画进场景的问题。
// 源项目全量重出；派生项目复用源项目的正片图，只重出本地化的冷开场。
// 用法：node scripts/regenerate-style-images.js [源项目id] [派生项目id]
import { copyFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'
import { startImages } from '../src/host.js'

const SOURCE = process.argv[2] || 'bk_de2cab223efa'
const DERIVED = process.argv[3] || 'bk_b335d94285f6'
const store = new Store()

async function wait(task, label) {
  const timer = setInterval(() => {
    console.log(`[${label}] ${task.done}/${task.total} ${task.message || ''}`)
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
  throw new Error(`${label}失败：${result?.error || (result?.stopped ? '已停止' : '未知错误')}`)
}

// 1) 关掉风格板参考图：这是本次画面污染的根因
await store.mutate(draft => {
  draft.settings = { ...(draft.settings ?? {}), styleSheet: false }
  for (const item of draft.items ?? []) {
    if (![SOURCE, DERIVED].includes(item.id)) continue
    item.settings = { ...(item.settings ?? {}), styleSheet: false, styleRef: '' }
  }
  return null
})
console.log('已关闭 styleSheet 参考图')

const state = await store.read()
const source = state.items.find(item => item.id === SOURCE)
const derived = state.items.find(item => item.id === DERIVED)
if (!source || !derived) throw new Error('找不到源项目或派生项目')
const secrets = await store.readSecrets()

// 2) 源项目全量重出
console.log(`\n=== ${SOURCE} 全量重出 ${source.segments.length} 段 ===`)
const srcTask = await startImages(null, store, secrets, SOURCE, null, '', { force: true })
assertOk(await wait(srcTask, `${SOURCE} 出图`), '源项目出图')

// 3) 正片图同步到派生项目；冷开场是本地化画面，不复制
const srcImages = join(store.itemDir(SOURCE), 'images')
const dstImages = join(store.itemDir(DERIVED), 'images')
let copied = 0
for (const name of await readdir(srcImages)) {
  if (!/^s\d+-\d+\.png$/.test(name)) continue
  await copyFile(join(srcImages, name), join(dstImages, name))
  copied += 1
}
console.log(`已同步 ${copied} 张正片图到 ${DERIVED}`)

// 4) 派生项目只重出冷开场
const cold = (derived.segments ?? []).find(seg => String(seg.imagePrefix ?? '') === 'cold')
if (cold) {
  console.log(`\n=== ${DERIVED} 重出冷开场 ${cold.shots?.length ?? 0} 张 ===`)
  const dstTask = await startImages(null, store, secrets, DERIVED, [cold.id], '', { force: true })
  assertOk(await wait(dstTask, `${DERIVED} 冷开场出图`), '派生项目冷开场出图')
}

// 5) 清掉成片，强制重渲
await store.mutate(draft => {
  for (const item of draft.items ?? []) {
    if ([SOURCE, DERIVED].includes(item.id)) item.render = null
  }
  return null
})

console.log('\n出图完成；成片已清空，下一步重渲。')
