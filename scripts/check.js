#!/usr/bin/env node
// 稿子体检的命令行入口。判据在 src/checks.js，和界面（GET /checks）共用同一套。
//
// 用法：
//   node scripts/check.js <项目 id 或标题片段>
//   node scripts/check.js --all
//   node scripts/check.js 玄武门 --json          # 机器可读，给 agent / CI
//   node scripts/check.js 玄武门 --strict        # 提醒也算失败
//
// 退出码：0 通过（可能有提醒/建议）· 1 有错误（--strict 时提醒也算）· 2 用法或找不到项目
import { Store } from '../src/store.js'
import { runChecks, summarize } from '../src/checks.js'

const args = process.argv.slice(2)
const flags = new Set(args.filter(arg => arg.startsWith('--')))
const query = args.find(arg => !arg.startsWith('--'))
const known = new Set(['--json', '--strict', '--all', '--help', '-h'])

// 短参数 -h 不会被收进 flags（flags 只收 -- 开头的），所以这里单独认 args
if (flags.has('--help') || args.includes('-h')) {
  console.log('用法：node scripts/check.js <项目 id 或标题片段> [--json] [--strict] [--all]')
  process.exit(0)
}
for (const flag of flags) {
  if (!known.has(flag)) {
    console.error(`未知参数：${flag}`)
    process.exit(2)
  }
}
if (!query && !flags.has('--all')) {
  console.error('用法：node scripts/check.js <项目 id 或标题片段> [--json] [--strict] [--all]')
  process.exit(2)
}

const store = new Store()
const state = await store.read()
const alive = (state.items ?? []).filter(item => !item.deletedAt)

/** 按 id 精确匹配，再按标题/主题包含匹配（命令行里打全名太麻烦）。 */
function pickItems() {
  if (flags.has('--all')) return alive
  const needle = String(query).trim().toLowerCase()
  const byId = alive.filter(item => item.id === query)
  if (byId.length) return byId
  const byText = alive.filter(item =>
    String(item.title ?? '').toLowerCase().includes(needle) ||
    String(item.topic ?? '').toLowerCase().includes(needle))
  return byText
}

const picked = pickItems()
if (!picked.length) {
  // --all 但一个项目都没有（全新环境 / 项目全删）：这是空状态，不是找不到项目。
  // CI 与定时任务要看到合法的空结果（--json 也照常输出），所以走正常退出。
  if (flags.has('--all')) {
    if (!flags.has('--json')) console.log('现在还没有项目。')
  } else {
    console.error(`没找到匹配「${query}」的项目。现有项目：`)
    for (const item of alive) console.error(`  ${item.id}  ${item.title || item.topic || '未命名'}`)
    process.exit(2)
  }
}

const results = picked.map(item => {
  const settings = { ...(state.settings ?? {}), ...(item.settings ?? {}) }
  return runChecks(item, settings)
})

const strict = flags.has('--strict')
const hasError = results.some(row => row.counts.error > 0)
const hasWarn = results.some(row => row.counts.warn > 0)
const failed = hasError || (strict && hasWarn)

if (flags.has('--json')) {
  console.log(JSON.stringify({ ok: !failed, strict, results }, null, 2))
} else {
  const mark = { error: '✗', warn: '!', info: '·' }
  for (const result of results) {
    console.log(`\n声画体检 · ${result.title || result.itemId}（${result.itemId}）`)
    console.log(`  ${summarize(result)} · 判据 ${result.version}`)
    for (const issue of result.issues) {
      const where = issue.segmentNo ? `第 ${issue.segmentNo} 段 · ` : ''
      console.log(`  ${mark[issue.level] ?? '·'} ${where}${issue.title}`)
      console.log(`     ${issue.detail}`)
      if (issue.hint) console.log(`     → ${issue.hint}`)
    }
    if (!result.issues.length) console.log('  没发现问题')
  }
  if (results.length > 1) {
    console.log(`\n共 ${results.length} 个项目：${failed ? '未通过' : '通过'}${strict ? '（strict）' : ''}`)
  }
}

// 不用 process.exit：大 JSON 走管道时 stdout 是异步写，直接退出会截断输出（文件重定向不受影响）。
// 设 exitCode 让 Node 刷完 stdout 再自然退出。
process.exitCode = failed ? 1 : 0
