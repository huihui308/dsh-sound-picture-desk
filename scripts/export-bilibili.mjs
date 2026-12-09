// Build a Bilibili-only publish package from the current final render.
// Usage: node scripts/export-bilibili.mjs bk_54f51bed60f5
import { copyFile, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Store } from '../src/store.js'
import { buildExport } from '../src/publish/export.js'
import { RULE_VERSION } from '../src/publish/rules.js'

const itemId = process.argv[2]
if (!itemId) throw new Error('usage: node scripts/export-bilibili.mjs <itemId>')

const store = new Store()
const state = await store.read()
const item = state.items.find(row => row.id === itemId)
if (!item) throw new Error('project not found')
if (!item.render?.path) throw new Error('还没有成片，先合成')

const publish = await store.readPublish(itemId)
const baseDir = store.itemDir(itemId)
const result = await buildExport({
  baseDir,
  item,
  publish,
  targets: ['bilibili'],
  ruleVersion: RULE_VERSION,
  chapters: [],
  language: item.language === 'en' ? 'en' : 'zh',
})

// B站章节在投稿页单独填；导出包里附一份，方便复制。
const chaptersPath = join(baseDir, 'renders', 'chapters.txt')
try {
  const chapters = await readFile(chaptersPath, 'utf8')
  await writeFile(join(result.absDir, 'bilibili', 'chapters.txt'), chapters, 'utf8')
} catch {
  // 没有章节文件不阻断导出
}

await store.mutatePublish(itemId, draft => {
  draft.exports = [...(draft.exports ?? []), {
    at: new Date().toISOString(),
    stamp: result.stamp,
    dir: result.relDir,
    targets: ['bilibili'],
  }].slice(-20)
  return null
})

console.log(JSON.stringify({
  stamp: result.stamp,
  dir: result.relDir,
  absDir: result.absDir,
  folderName: result.folderName,
}, null, 2))
