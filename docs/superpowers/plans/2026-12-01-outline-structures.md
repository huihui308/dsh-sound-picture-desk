# 可编辑大纲 + 结构模板 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把长解说的写稿拆成「生成大纲 → 人工编辑 → 按大纲扩写」，并引入可扩展的结构模板（P0 先做 `entireHistory` 与 `ordeal`）。

**Architecture:** 新增 `src/structures.js` 作为结构注册表，负责大纲/扩写 prompt、章节区间和清洗；`src/script.js` 把 `writeLongScript` 拆成 `generateOutline` + `expandOutline`，保留旧 wrapper；`src/host.js` 增加 `outline` / `outline/save` / `expand` 三个接口；`client.js` 在稿子页加大纲卡和新建时的结构选择。

**Tech Stack:** Node >=20 ESM、Node test runner、无构建步骤的手写 `client.js`、DSH plugin host。

**Spec:** `docs/superpowers/specs/2026-12-01-bilingual-longform-p0-design.md`

## Global Constraints

- Node >=20，ESM import；不要引入新依赖。
- 单文件测试：`node --test test/<file>.test.js`；全量：`npm test`。
- `client.js` 没有构建步骤，改完刷新页面即可；改到 `src/*` 必须重启 `dsh web` 才生效。
- **不要提交 git，除非用户明确要求。** 每个任务末尾的 commit 是可选检查点。
- 中文注释与界面文案与现有代码保持一致；不要重排无关代码。
- 短视频（`format: 'short'`）与老项目（没有 `outline` / `structure`）行为必须不变。
- 保留 `writeLongScript` / `normalizeOutline` / `buildOutlineSystem` / `buildChapterSystem` 的旧导出，老测试与老调用方不炸。

---

## 文件结构

- Create `src/structures.js` — 结构注册表、大纲/扩写 prompt、章节清洗与 warnings。
- Modify `src/script.js` — 拆分 `generateOutline` / `expandOutline`，保留 `writeLongScript` wrapper。
- Modify `src/host.js` — 新接口、`createItem` 结构字段、`state` 暴露结构列表、清图 helper。
- Modify `client.js` — 新建结构选择、稿子页大纲卡、阶段提示。
- Create `test/structures.test.js` — 结构注册表与大纲清洗。
- Modify `test/script-long.test.js` — 拆分后的写稿函数。
- Create `test/outline-routes.test.js` — `outline` / `outline/save` / `expand` 路由。
- Modify `test/click-smoke.test.js` — 长解说大纲卡按钮冒烟。
- Modify `README.md` / `docs/DETAIL.md` — 新流程说明。

---

### Task 1: 结构注册表

**Files:**
- Create: `src/structures.js`
- Create: `test/structures.test.js`

**Interfaces:**
- Produces: `LONG_FORM`、`STRUCTURES`、`structureOf(id)`、`structureList()`、`normalizeStructuredOutline(parsed, { structure, minutes, language })`
- `structureOf(id)` 返回 `{ id, label, note, minChapters, maxChapters, minSeconds, maxSeconds, outlineSystem(language), chapterSystem(language), warnings(outline, { minutes, language }) }`
- `normalizeStructuredOutline` 返回 `{ title, angle, structure, chapters, warnings, generatedAt }`；章节不足时抛错。

- [ ] **Step 1: 写失败测试**

Create `test/structures.test.js`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { STRUCTURES, normalizeStructuredOutline, structureList, structureOf } from '../src/structures.js'

const chapters = (n, seconds = 90, title = i => `第 ${i + 1} 步`) => Array.from({ length: n }, (_, i) => ({
  title: title(i),
  seconds,
  beats: ['具体事实一', '具体事实二'],
}))

test('structureOf：未知 id 落回 entireHistory', () => {
  assert.equal(structureOf('nope').id, 'entireHistory')
  assert.equal(structureOf(undefined).id, 'entireHistory')
})

test('structureList：P0 暴露两个结构', () => {
  assert.deepEqual(structureList().map(row => row.id), ['entireHistory', 'ordeal'])
})

test('normalizeStructuredOutline：entireHistory 保留章数并按目标重分配秒数', () => {
  const outline = normalizeStructuredOutline({ title: '日本史', chapters: chapters(10) }, { structure: 'entireHistory', minutes: 10 })
  assert.equal(outline.structure, 'entireHistory')
  assert.equal(outline.chapters.length, 10)
  const total = outline.chapters.reduce((sum, row) => sum + row.seconds, 0)
  assert.ok(Math.abs(total - 600) <= 20, `总秒数应接近 600，实际 ${total}`)
})

test('normalizeStructuredOutline：ordeal 用 6–10 章、60–120 秒的区间', () => {
  const outline = normalizeStructuredOutline({ title: '牢里', chapters: chapters(6, 30) }, { structure: 'ordeal', minutes: 10 })
  assert.equal(outline.structure, 'ordeal')
  assert.ok(outline.chapters.every(row => row.seconds >= 60 && row.seconds <= 120))
})

test('normalizeStructuredOutline：章太少按结构报错', () => {
  assert.throws(
    () => normalizeStructuredOutline({ chapters: chapters(5) }, { structure: 'ordeal', minutes: 10 }),
    /至少要 6 章/,
  )
})

test('normalizeStructuredOutline：ordeal 给年代标题和缺少「你」的提醒', () => {
  const outline = normalizeStructuredOutline({
    title: '流程',
    chapters: chapters(6, 90, i => (i === 0 ? '公元 1600 年' : `第 ${i + 1} 步`)),
  }, { structure: 'ordeal', minutes: 10 })
  assert.ok(outline.warnings.some(text => text.includes('年代标题')))
  assert.ok(outline.warnings.some(text => text.includes('你')))
})

test('normalizeStructuredOutline：总时长偏离目标给提醒', () => {
  const outline = normalizeStructuredOutline({ chapters: chapters(6, 45) }, { structure: 'entireHistory', minutes: 30 })
  assert.ok(outline.warnings.some(text => text.includes('25%')))
})

test('结构 prompt：entireHistory 英文提示、ordeal 第二人称提示', () => {
  assert.match(STRUCTURES.entireHistory.outlineSystem('en'), /全英文/)
  assert.match(STRUCTURES.ordeal.outlineSystem('zh'), /第二人称/)
  assert.match(STRUCTURES.ordeal.chapterSystem('zh'), /你/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/structures.test.js`
Expected: FAIL，`Cannot find module '../src/structures.js'`

- [ ] **Step 3: 实现 `src/structures.js`**

```js
// 长解说的结构模板：大纲 prompt、章节区间、清洗规则都收在这里。
// script.js 只负责调模型和落盘；换结构不用改写稿主流程。

export const LONG_FORM = {
  minMinutes: 10,
  maxMinutes: 30,
  minChapters: 6,
  maxChapters: 13,
  chaptersPerBatch: 3,
}

const OUTPUT_JSON = '{"title":"...","angle":"一句话立意","chapters":[{"title":"...","seconds":90,"beats":["...","..."]}]}'

function langHint(language) {
  return language === 'en' ? '\n语言：全英文，给英语观众听；历史名词用通行英文写法。' : ''
}

function entireHistoryOutline(language) {
  return `你是长解说的总编剧。先搭骨架，不写正文。

给出一部片子的标题、一句话立意，和 10–13 章。每章要有：
- title：章节名，8–14 字，必须是具体的事件、制度、器物或问题；禁止「背景介绍」「历史影响」这类空章。
- seconds：这一章讲多久，60–110 秒。
- beats：3–5 个必须讲到的具体事实（人名、年份、数字、器物、动作），写成短句。

结构硬要求：
1. 第 1 章在 30 秒内抛出反常识的问题或结论，禁止从「很久以前」开始铺。
2. 中段按时间或因果推进，每章回答一个「为什么」或「怎么做到」，章与章不许重复同一个论点。
3. 最后两章收束：先给一个反直觉的结论，再给一个今天还能看到的痕迹。
4. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

function ordealOutline(language) {
  return `你是长解说的总编剧。这一次写「第二人称流程」：听众不是旁观者，而是正在经历这件事的人。

给出一部片子的标题、一句话立意，和 6–10 章。每章要有：
- title：章节名，8–14 字，写成这一步发生了什么（例：「你被带进牢里」「审讯从名字开始」）；不要用年代或「背景」。
- seconds：这一章讲多久，60–120 秒。
- beats：3–5 个必须讲到的具体事实（谁、在哪、做什么、数字、器物），写成短句。

结构硬要求：
1. 第 1 章直接把「你」丢进现场：你已经在那个处境里，不要从「很久以前」开始。
2. 每一章推进流程的下一个阶段：你做了什么 → 对方怎么处置 → 你付出什么代价；章与章按流程或因果推进，不按年代。
3. 全篇第二人称，大纲里要能看出「你」；不要写成第三人称历史综述。
4. 最后两章收束：先给一个反直觉的结论（这套流程真正维护的是什么），再给一个今天还能看到的痕迹。
5. 所有数字和专有名词必须真实；不确定就换成确定的说法，绝不编。${langHint(language)}

只输出 JSON，不要解释：
${OUTPUT_JSON}`
}

const CHAPTER_RULES = [
  '每章 6–10 句，每句 18–30 个汉字（英文 10–16 词），用句号收尾。一句一个画面，句子就是后面的分镜单位。',
  '只写这一章 beats 里的具体事实；数字拿不准就写「大约」，不编精确值。',
  '句子之间靠事实推进，禁止「接下来」「让我们看看」「话虽如此」这类过场话。',
  '每章最后一句留扣子，指向下一章要回答的问题。',
  '不写章节标题、不写小标题、不写「画面：」这类提示。',
  '每章另给 image：这一章最有代表性的一个画面，25–60 字，只写看得见的主体、动作、环境、光。',
]

function chapterSystem(language, extraRules = []) {
  const rules = [...CHAPTER_RULES, ...extraRules]
  const hint = language === 'en' ? '\n语言：全英文，短句，一句一个意思；不要中文式排比。' : ''
  return `你是长解说撰稿人。给你几章大纲，把每章写成可以直接念的旁白。

规则：
${rules.map((rule, index) => `${index + 1}. ${rule}`).join('\n')}${hint}

只输出 JSON：
{"chapters":[{"idx":0,"text":"这一章的旁白","image":"这一章的画面"}]}`
}

function duplicateTitleWarnings(chapters) {
  const seen = new Set()
  const warnings = []
  for (const row of chapters) {
    if (seen.has(row.title)) warnings.push(`章节名重复：${row.title}`)
    seen.add(row.title)
  }
  return warnings
}

function durationWarnings(chapters, minutes) {
  const total = chapters.reduce((sum, row) => sum + row.seconds, 0)
  const want = Number(minutes) * 60
  if (!want) return []
  return Math.abs(total - want) / want > 0.25
    ? [`总时长 ${Math.round(total / 60)} 分钟，与目标 ${minutes} 分钟差超过 25%`]
    : []
}

export const STRUCTURES = {
  entireHistory: {
    id: 'entireHistory',
    label: '通史压缩',
    note: '一条时间线讲完，开场抛反常问题',
    minChapters: 6,
    maxChapters: 13,
    minSeconds: 45,
    maxSeconds: 120,
    outlineSystem: entireHistoryOutline,
    chapterSystem: language => chapterSystem(language),
    warnings(outline, { minutes = 18 } = {}) {
      return [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
    },
  },
  ordeal: {
    id: 'ordeal',
    label: '第二人称流程',
    note: '跟着「你」走完一场流程，章节是阶段不是年代',
    minChapters: 6,
    maxChapters: 10,
    minSeconds: 60,
    maxSeconds: 120,
    outlineSystem: ordealOutline,
    chapterSystem: language => chapterSystem(language, [
      '全篇第二人称：每章至少 3 句以「你」为主语；不要写成「他/他们」的历史综述。',
      '每一句都是流程的一步：你看到什么、对方做什么、你被带到哪里；少写抽象总结。',
    ]),
    warnings(outline, { minutes = 18 } = {}) {
      const list = [...durationWarnings(outline.chapters, minutes), ...duplicateTitleWarnings(outline.chapters)]
      const first = outline.chapters[0]
      if (first && !/你/.test(`${first.title}${(first.beats ?? []).join('')}`)) {
        list.push('第 1 章没有出现「你」，第二人称流程可能写成了第三人称')
      }
      for (const row of outline.chapters) {
        if (/^(第?\s*\d+\s*年|公元)/.test(row.title)) {
          list.push(`「${row.title}」像年代标题，第二人称流程更适合写「这一步发生了什么」`)
        }
      }
      return list
    },
  },
}

export function structureOf(id) {
  return STRUCTURES[id] ?? STRUCTURES.entireHistory
}

export function structureList() {
  return Object.values(STRUCTURES).map(row => ({
    id: row.id,
    label: row.label,
    note: row.note,
    minChapters: row.minChapters,
    maxChapters: row.maxChapters,
    minSeconds: row.minSeconds,
    maxSeconds: row.maxSeconds,
  }))
}

export function normalizeStructuredOutline(parsed, { structure = 'entireHistory', minutes = 18, language = 'zh' } = {}) {
  const shape = structureOf(structure)
  const raw = Array.isArray(parsed?.chapters) ? parsed.chapters : []
  const chapters = raw
    .map(row => ({
      title: String(row?.title ?? '').trim().slice(0, 40),
      seconds: Math.max(shape.minSeconds, Math.min(shape.maxSeconds, Math.round(Number(row?.seconds) || 90))),
      beats: (Array.isArray(row?.beats) ? row.beats : [])
        .map(beat => String(beat ?? '').trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 5),
    }))
    .filter(row => row.title && row.beats.length)
    .slice(0, shape.maxChapters)
  if (chapters.length < shape.minChapters) {
    throw new Error(`大纲只给了 ${chapters.length} 章，至少要 ${shape.minChapters} 章才撑得起长解说，重试一次`)
  }
  const want = Math.max(LONG_FORM.minMinutes, Math.min(LONG_FORM.maxMinutes, Number(minutes) || 18)) * 60
  const sum = chapters.reduce((total, row) => total + row.seconds, 0)
  const scale = sum > 0 ? want / sum : 1
  for (const row of chapters) {
    row.seconds = Math.max(shape.minSeconds, Math.min(shape.maxSeconds, Math.round(row.seconds * scale)))
  }
  return {
    title: String(parsed?.title ?? '').trim().slice(0, 60),
    angle: String(parsed?.angle ?? '').trim().slice(0, 200),
    structure: shape.id,
    chapters,
    warnings: shape.warnings({ chapters }, { minutes, language }),
    generatedAt: new Date().toISOString(),
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test test/structures.test.js`
Expected: PASS（8 tests）

- [ ] **Step 5: 可选 commit（仅在用户要求时）**

```bash
git add src/structures.js test/structures.test.js
git commit -m "feat(longform): add structure registry and outline normalization"
```

---

### Task 2: 写稿拆成 generateOutline / expandOutline

**Files:**
- Modify: `src/script.js`（导入 + 长解说段 255–468 行）
- Modify: `test/script-long.test.js`

**Interfaces:**
- Consumes: `LONG_FORM`、`structureOf`、`normalizeStructuredOutline` from `./structures.js`
- Produces:
  - `generateOutline(ctx, { topic, rawText, settings, signal, route, references, onProgress, language }) -> Promise<{ outline }>`
  - `expandOutline(ctx, outline, { topic, settings, signal, route, onProgress, language }) -> Promise<{ title, angle, segments, outline }>`
  - `writeLongScript(ctx, opts) -> Promise<{ title, angle, segments, outline }>`（兼容旧调用）
  - `buildOutlineSystem(language, structure)`、`buildChapterSystem(language, structure)`、`normalizeOutline(parsed, { minutes, language, structure })`

- [ ] **Step 1: 追加失败测试**

在 `test/script-long.test.js` 顶部补 import：

```js
import { buildOutlineSystem, expandOutline, generateOutline } from '../src/script.js'
```

在文件末尾追加：

```js
test('generateOutline：只出大纲，不产生 segments', async () => {
  const ctx = fakeCtx([outlineJson])
  const result = await generateOutline(ctx, {
    topic: '日本史',
    settings: { targetMinutes: 18, structure: 'ordeal' },
    language: 'zh',
  })
  assert.equal(result.outline.structure, 'ordeal')
  assert.equal(result.outline.chapters.length, 10)
  assert.equal(result.segments, undefined)
})

test('expandOutline：用现成大纲扩写，保留 structure', async () => {
  const ctx = fakeCtx([chapterJson])
  const outline = normalizeOutline(JSON.parse(outlineJson), { minutes: 18, structure: 'entireHistory' })
  const result = await expandOutline(ctx, outline, { topic: '日本史', language: 'zh' })
  assert.equal(result.outline.structure, 'entireHistory')
  assert.ok(result.segments.length >= 4)
  assert.ok(result.segments.every(row => row.text && row.chapter))
})

test('buildOutlineSystem：可以按结构切换', () => {
  assert.match(buildOutlineSystem('zh', 'entireHistory'), /通史|时间线|10–13 章/)
  assert.match(buildOutlineSystem('zh', 'ordeal'), /第二人称/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/script-long.test.js`
Expected: FAIL，`generateOutline is not a function` 或 `expandOutline is not a function`

- [ ] **Step 3: 改写 `src/script.js`**

在文件顶部 import 区加：

```js
import { LONG_FORM, normalizeStructuredOutline, structureOf } from './structures.js'

export { LONG_FORM }
```

删除原来的：

```js
export const LONG_FORM = {
  minMinutes: 10,
  maxMinutes: 30,
  minChapters: 6,
  maxChapters: 13,
  chaptersPerBatch: 3,
}
```

把 `buildOutlineSystem` 换成委托版：

```js
export function buildOutlineSystem(language = 'zh', structure = 'entireHistory') {
  return structureOf(structure).outlineSystem(language)
}
```

把 `normalizeOutline` 换成委托版：

```js
export function normalizeOutline(parsed, { minutes = 18, language = 'zh', structure = 'entireHistory' } = {}) {
  return normalizeStructuredOutline(parsed, { structure, minutes, language })
}
```

把 `buildChapterSystem` 换成委托版：

```js
export function buildChapterSystem(language = 'zh', structure = 'entireHistory') {
  return structureOf(structure).chapterSystem(language)
}
```

把原 `writeLongScript` 整段替换为：

```js
export async function generateOutline(ctx, { topic, rawText, settings, signal, route, references, onProgress, language = 'zh' }) {
  const shape = structureOf(settings?.structure ?? 'entireHistory')
  const minutes = Math.max(LONG_FORM.minMinutes, Math.min(LONG_FORM.maxMinutes, Number(settings?.targetMinutes) || 18))
  const chapterCount = Math.max(shape.minChapters, Math.min(shape.maxChapters, Math.round(minutes * 0.65)))
  if (onProgress) onProgress({ reasoning: 0, text: 0, phase: 'outline' })
  const outlineCall = await callModel(ctx, {
    system: shape.outlineSystem(language),
    user: buildOutlinePrompt({ topic, rawText, minutes, chapterCount, references, language }),
    maxTokens: 8000,
    signal,
    route,
    onProgress,
  })
  const outline = normalizeStructuredOutline(extractJson(outlineCall.text), { structure: shape.id, minutes, language })
  if (!outline.title) outline.title = String(topic).slice(0, 60)
  return { outline }
}

export async function expandOutline(ctx, outline, { topic, settings, signal, route, onProgress, language = 'zh' }) {
  const shape = structureOf(outline?.structure ?? settings?.structure ?? 'entireHistory')
  const chapters = Array.isArray(outline?.chapters) ? outline.chapters : []
  if (!chapters.length) throw new Error('还没有大纲，先生成大纲')
  const segments = []
  let tail = ''
  for (let i = 0; i < chapters.length; i += LONG_FORM.chaptersPerBatch) {
    const batch = chapters.slice(i, i + LONG_FORM.chaptersPerBatch)
    const call = await callModel(ctx, {
      system: shape.chapterSystem(language),
      user: buildChapterBatchPrompt({ chapters: batch, topic: outline.title || topic, previousTail: tail, language }),
      maxTokens: Math.min(24000, 2000 + batch.reduce((sum, row) => sum + chapterChars(row.seconds, language), 0) * 2),
      signal,
      route,
      onProgress,
    })
    const rows = normalizeChapterExpand(extractJson(call.text), batch)
    if (!rows.length) throw new Error('扩写返回的章节对不上号，重试一次')
    for (const row of rows) {
      const chapter = batch[row.idx]
      const chunks = packChapterSegments(row.text, chapter.seconds, language)
      chunks.forEach((text, index) => {
        segments.push({
          id: newId('seg'),
          idx: segments.length,
          text,
          imagePrompt: index === 0 ? row.image : '',
          chapter: chapter.title,
          imagePath: null,
          audioPath: null,
          audioSecs: 0,
          error: null,
        })
      })
      tail = row.text.slice(-80)
    }
  }
  if (segments.length < 4) throw new Error('长解说只落出几段，重试一次或换个题材')
  return {
    title: outline.title || String(topic).slice(0, 40),
    angle: outline.angle,
    segments,
    outline,
  }
}

/** 兼容旧调用：没有现成大纲就先生成，再扩写。 */
export async function writeLongScript(ctx, opts) {
  const outline = opts.outline ?? (await generateOutline(ctx, opts)).outline
  return expandOutline(ctx, outline, opts)
}
```

注意：`chapterChars`、`buildOutlinePrompt`、`buildChapterBatchPrompt`、`normalizeChapterExpand`、`packChapterSegments` 保持原样，不要动。

- [ ] **Step 4: 跑老测试 + 新测试**

Run: `node --test test/script-long.test.js test/structures.test.js`
Expected: PASS，旧 6 条 + 新 3 条全过

- [ ] **Step 5: 可选 commit（仅在用户要求时）**

```bash
git add src/script.js test/script-long.test.js
git commit -m "refactor(longform): split outline generation from chapter expansion"
```

---

### Task 3: Host 接口与创建项目

**Files:**
- Modify: `src/host.js`（import、`resetImages`、`startOutline`、`startExpand`、`startScript`、POST switch、`createItem`、`state` GET）
- Create: `test/outline-routes.test.js`

**Interfaces:**
- Consumes: `generateOutline`、`expandOutline` from `./script.js`；`structureOf`、`structureList` from `./structures.js`
- Produces HTTP：
  - `POST /sound-picture-desk/outline { id, regenerate? }`
  - `POST /sound-picture-desk/outline/save { id, outline }`
  - `POST /sound-picture-desk/expand { id, replace? }`
  - `GET /sound-picture-desk/state` 增加 `structures`
  - `POST /sound-picture-desk/create` 接受 `structure`

- [ ] **Step 1: 写失败路由测试**

Create `test/outline-routes.test.js`:

```js
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const LONG_ID = 'bk_outline_long'
const EXPAND_ID = 'bk_outline_expand'
let home = ''
let server = null
let base = ''
const savedEnv = {}

const chapters = n => Array.from({ length: n }, (_, i) => ({
  title: `第 ${i + 1} 步`,
  seconds: 90,
  beats: [`事实 ${i + 1}`],
}))

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-outline-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const now = new Date().toISOString()
  const baseItem = {
    topic: '测试', createdAt: now, updatedAt: now, log: [], language: 'zh',
    targetMinutes: 12, format: 'long', settings: { format: 'long', structure: 'ordeal' },
  }
  await mkdir(join(root, 'projects', LONG_ID), { recursive: true })
  await mkdir(join(root, 'projects', EXPAND_ID), { recursive: true })
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [
      { ...baseItem, id: LONG_ID, title: '大纲测试', segments: [] },
      {
        ...baseItem, id: EXPAND_ID, title: '扩写测试',
        outline: { title: '扩写测试', angle: '', structure: 'ordeal', chapters: chapters(6), warnings: [] },
        segments: [{ id: 'seg_1', idx: 0, text: '已有稿子', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: null }],
      },
    ],
  }))
  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const ctx = {
    webServer,
    connection,
    get: name => (name === 'webServer' ? webServer : name === 'connection' ? connection : null),
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
  if (!handler) throw new Error('Host 没有注册 /sound-picture-desk 路由')
  server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
})

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve))
  if (home) await rm(home, { recursive: true, force: true })
  for (const key of ['HOME', 'DSH_HOME']) {
    if (savedEnv[key] === undefined) delete process.env[key]
    else process.env[key] = savedEnv[key]
  }
})

test('GET state：暴露结构列表', async () => {
  const res = await fetch(base + '/state')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.structures.map(row => row.id), ['entireHistory', 'ordeal'])
})

test('outline/save：按项目结构清洗并落盘', async () => {
  const res = await postJson('/outline/save', { id: LONG_ID, outline: { title: '流程', angle: '', chapters: chapters(6) } })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.item.outline.structure, 'ordeal')
  assert.equal(body.item.outline.chapters.length, 6)
})

test('outline/save：章太少按结构报错', async () => {
  const res = await postJson('/outline/save', { id: LONG_ID, outline: { chapters: chapters(1) } })
  assert.equal(res.status, 400)
})

test('outline：已有大纲且未确认重出时 409', async () => {
  const res = await postJson('/outline', { id: EXPAND_ID })
  assert.equal(res.status, 409)
})

test('expand：已有稿子且未确认替换时 409', async () => {
  const res = await postJson('/expand', { id: EXPAND_ID })
  assert.equal(res.status, 409)
})

test('create：长解说带结构', async () => {
  const res = await postJson('/create', { topic: '新长片', format: 'long', structure: 'ordeal', targetMinutes: 18 })
  assert.equal(res.status, 200)
  const body = await res.json()
  const created = body.items.find(row => row.id === body.id)
  assert.equal(created.settings.structure, 'ordeal')
  assert.equal(created.format, 'long')
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/outline-routes.test.js`
Expected: FAIL，`GET state` 没有 `structures`，或 `POST /outline/save` 返回 404

- [ ] **Step 3: 改 `src/host.js`**

3a. import 行：

```js
import { TONES, VISUAL_STYLES, expandOutline, generateOutline, styleLabel, writeLongScript, writeScript } from './script.js'
import { structureList, structureOf } from './structures.js'
```

3b. 在 `startScript` 前加清图 helper：

```js
/** 换稿后旧图不再被引用；先落盘再清图，失败只记日志，不把成功写稿判成失败。 */
async function resetImages(store, itemId) {
  const dirs = await store.ensureItemDirs(itemId)
  await rm(dirs.images, { recursive: true, force: true })
    .then(() => mkdir(dirs.images, { recursive: true }))
    .catch(err => {
      console.warn(`[sound-picture-desk] 清理旧分镜图失败：${String(err?.message ?? err).slice(0, 160)}`)
    })
}
```

3c. 把 `startScript` 里的清图块替换成：

```js
    await resetImages(store, itemId)
```

并把 writer 选择改成：

```js
    const writer = isLong
      ? (item.outline?.chapters?.length
        ? (innerCtx, opts) => expandOutline(innerCtx, item.outline, opts)
        : writeLongScript)
      : writeScript
```

3d. 在 `startScript` 后加：

```js
/** 只生成大纲：不动现有 segments，方便用户先改骨架再扩写。 */
async function startOutline(ctx, store, itemId, regenerate) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const isLong = item.format === 'long' || item.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说需要先搭大纲'), { status: 400 })
  if (item.outline?.chapters?.length && !regenerate) {
    throw Object.assign(new Error('已经有大纲了；要重出请点「重新生成大纲」'), { status: 409 })
  }
  const settings = effectiveSettings(state, item)
  return startTask(itemId, 'outline', 1, async ({ report, signal }) => {
    report(0, '正在搭大纲…', 1)
    const { outline } = await generateOutline(ctx, {
      topic: item.topic,
      rawText: item.rawText,
      settings: { ...settings, targetMinutes: item.targetMinutes },
      signal,
      route: item.model ?? null,
      references: item.references ?? [],
      language: item.language === 'en' ? 'en' : 'zh',
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在写大纲（已 ${text} 字，思考 ${reasoning} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字）`, 1)
      },
    })
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.outline = outline
      target.updatedAt = new Date().toISOString()
      target.log.push({
        at: new Date().toISOString(),
        text: `大纲：${outline.chapters.length} 章 · ${structureOf(outline.structure).label}`,
      })
      return null
    })
    report(1, '大纲写好了')
    return { chapters: outline.chapters.length }
  }, { timeoutMs: 20 * 60 * 1000 })
}

/** 按已有大纲扩写；replace=false 时拒绝覆盖现有稿子。 */
async function startExpand(ctx, store, itemId, replace) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const isLong = item.format === 'long' || item.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说走大纲扩写'), { status: 400 })
  if (!item.outline?.chapters?.length) throw Object.assign(new Error('还没有大纲，先生成大纲'), { status: 400 })
  if (item.segments?.length && !replace) {
    throw Object.assign(new Error('扩写会替换现有稿子、配音和图片；确认后重试'), { status: 409 })
  }
  const settings = effectiveSettings(state, item)
  return startTask(itemId, 'script', 1, async ({ report, signal }) => {
    report(0, '正在按大纲扩写…', 1)
    const result = await expandOutline(ctx, item.outline, {
      topic: item.topic,
      settings: { ...settings, targetMinutes: item.targetMinutes },
      signal,
      route: item.model ?? null,
      language: item.language === 'en' ? 'en' : 'zh',
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在写正文（已 ${text} 字，思考 ${reasoning} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字），还没开始落笔`, 1)
      },
    })
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.title = result.title || target.title
      target.angle = result.angle || target.angle
      target.segments = result.segments
      target.outline = result.outline
      target.render = null
      target.updatedAt = new Date().toISOString()
      target.log.push({
        at: new Date().toISOString(),
        text: `扩写：${result.outline.chapters.length} 章 / ${result.segments.length} 段`,
      })
      return result.segments.length
    })
    await resetImages(store, itemId)
    report(1, '稿件写好了')
    return { segments: result.segments.length }
  })
}
```

3e. 在 POST switch 的 `case 'script':` 前插入：

```js
    case 'outline': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startOutline(ctx, store, id, body.regenerate === true)
      return json(res, 200, {
        task: publicTask(id) ?? { kind: 'outline', running: true },
        started: Boolean(task),
      })
    }
    case 'outline/save': {
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const state = await store.read()
      const item = findItem(state, id)
      const structure = structureOf(item.settings?.structure ?? 'entireHistory')
      let outline
      try {
        outline = normalizeStructuredOutline(body.outline, {
          structure: structure.id,
          minutes: item.targetMinutes,
          language: item.language === 'en' ? 'en' : 'zh',
        })
      } catch (err) {
        throw Object.assign(new Error(err?.message ?? '大纲不完整'), { status: 400 })
      }
      const { state: next } = await store.mutate(draft => {
        const target = findItem(draft, id)
        target.outline = outline
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(next, id)) })
    }
    case 'expand': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startExpand(ctx, store, id, body.replace === true)
      return json(res, 200, {
        task: publicTask(id) ?? { kind: 'script', running: true },
        started: Boolean(task),
      })
    }
```

注意：`outline/save` 用到了 `normalizeStructuredOutline`，在 host import 里补：

```js
import { normalizeStructuredOutline, structureList, structureOf } from './structures.js'
```

3f. `createItem`（约 699 行）在 `const format = ...` 后加：

```js
  const structure = format === 'long' ? structureOf(body.structure).id : ''
```

在 `settings` 对象里加：

```js
        ...(format === 'long' ? { structure } : {}),
```

放在 `format,` 后面即可。

3g. `GET state` 的返回里，在 `stages` 后加：

```js
        structures: structureList(),
```

- [ ] **Step 4: 跑路由测试**

Run: `node --test test/outline-routes.test.js`
Expected: PASS（6 tests）

- [ ] **Step 5: 跑 Host 回归**

Run: `node --test test/host-routes.test.js test/host-http.test.js test/anchors-add.test.js`
Expected: PASS

- [ ] **Step 6: 可选 commit（仅在用户要求时）**

```bash
git add src/host.js test/outline-routes.test.js
git commit -m "feat(longform): add outline and expand routes"
```

---

### Task 4: 界面（新建结构 + 大纲卡）

**Files:**
- Modify: `client.js`
- Modify: `test/click-smoke.test.js`

**Interfaces:**
- Consumes: `data.structures` from `GET state`；`outline` / `outline/save` / `expand` 接口
- Produces: `OutlineCard` 组件、`DEFAULT_STRUCTURES` 常量、新建对话框的 `structure` 字段

- [ ] **Step 1: 加默认结构常量**

在 `client.js` 顶部常量区（`const TAB_MARK` 附近）加：

```js
    const DEFAULT_STRUCTURES = [
      { id: 'entireHistory', label: '通史压缩', note: '一条时间线讲完，开场抛反常问题' },
      { id: 'ordeal', label: '第二人称流程', note: '跟着「你」走完一场流程，章节是阶段不是年代' },
    ]
```

- [ ] **Step 2: 新建对话框加结构选择**

把 `NewDialog` 签名（约 4725 行）改成：

```js
    function NewDialog({ error, onClose, onCreate, initialTopic = '', styles = [], structures = [] }) {
```

在 `const [format, setFormat] = useState('short')` 后加：

```js
      const [structure, setStructure] = useState('entireHistory')
```

在「体裁」那一行之后（`format === 'long' ? '12–30 分钟…' : '1–10 分钟…'` 的 `h('div', { className: 'sd-dur', ... }, ...)` 之后）插入：

```js
            format === 'long' ? h('div', { className: 'sd-dur', style: { marginTop: 12 } },
              h('span', { className: 'sd-find-lb' }, '结构'),
              (structures.length ? structures : DEFAULT_STRUCTURES).map(row => h('button', {
                key: row.id, className: 'sd-dur-chip', type: 'button',
                'data-on': structure === row.id ? '1' : '0',
                title: row.note ?? '',
                onClick: () => setStructure(row.id),
              }, row.label)),
              h('span', { className: 'sd-dur-tip', style: { marginTop: 0, marginLeft: 6 } },
                (structures.length ? structures : DEFAULT_STRUCTURES).find(row => row.id === structure)?.note ?? '')) : null,
```

把 `submit` 的 payload 改成：

```js
          await onCreate({
            topic: topic.trim(), targetMinutes: Number(minutes) || 5, rawText, language, format,
            structure: format === 'long' ? structure : undefined,
            segmentSeconds: segSeconds, visualStyle, width: aspectW, height: aspectH,
            shotMode: 'sentence',
          })
```

把调用处（约 896 行）改成：

```js
          creating ? h(NewDialog, {
            error: notice?.tone === 'error' ? notice.text : null,
            initialTopic: newTopic,
            styles: data.styles ?? [],
            structures: data.structures ?? [],
            onClose: () => { setCreating(false); setNewTopic('') },
```

- [ ] **Step 3: 加 `OutlineCard` 组件**

在 `ScriptPage` 前插入：

```js
    function cloneOutline(outline) {
      if (!outline) return null
      return {
        title: String(outline.title ?? ''),
        angle: String(outline.angle ?? ''),
        structure: outline.structure ?? 'entireHistory',
        chapters: (outline.chapters ?? []).map(row => ({
          title: String(row.title ?? ''),
          seconds: Number(row.seconds) || 90,
          beats: Array.isArray(row.beats) ? [...row.beats] : [],
        })),
      }
    }

    function OutlineCard({ item, data, disabled, onAction }) {
      const task = item.task
      const busy = disabled || Boolean(task?.running)
      const outline = item.outline
      const structures = data.structures?.length ? data.structures : DEFAULT_STRUCTURES
      const structure = structures.find(row => row.id === (outline?.structure ?? item.settings?.structure)) ?? structures[0]
      const [draft, setDraft] = useState(() => cloneOutline(outline))
      const [confirmReplace, setConfirmReplace] = useState(false)
      // 只在「生成了新大纲」或「换项目」时重置草稿；轮询返回同一个对象不打断编辑
      useEffect(() => { setDraft(cloneOutline(outline)) }, [item.id, outline?.generatedAt])

      if (!outline) {
        return h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '大纲'),
          h('div', { className: 'sd-hint' }, `结构：${structure.label} · ${structure.note ?? ''}`),
          h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
            h('button', {
              className: 'sd-btn', type: 'button', disabled: busy,
              onClick: () => onAction('outline', { id: item.id }, '正在搭大纲…'),
            }, task?.running && task.kind === 'outline' ? '正在搭大纲…' : '生成大纲')),
          task?.running && task.kind === 'outline'
            ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, task.message)
            : null)
      }
      if (!draft) return null

      const total = draft.chapters.reduce((sum, row) => sum + (Number(row.seconds) || 0), 0)
      const patch = (index, next) => setDraft(prev => ({
        ...prev,
        chapters: prev.chapters.map((row, i) => (i === index ? { ...row, ...next } : row)),
      }))
      const save = () => onAction('outline/save', {
        id: item.id,
        outline: {
          ...draft,
          chapters: draft.chapters.map(row => ({
            title: String(row.title ?? '').trim(),
            seconds: Number(row.seconds) || 90,
            beats: (row.beats ?? []).map(s => String(s).trim()).filter(Boolean),
          })),
        },
      }, '大纲已保存')
      const expand = () => {
        if (item.counts.segments) { setConfirmReplace(true); return }
        onAction('expand', { id: item.id }, '正在按大纲扩写…')
      }

      return h('div', { className: 'sd-card-block' },
        h('div', { className: 'sd-block-title' }, `大纲 · ${structure.label}`),
        h('div', { className: 'sd-hint' },
          `${draft.chapters.length} 章 · 合计 ${formatSecs(total)} · 目标 ${formatSecs((item.targetMinutes || 0) * 60)}`),
        draft.chapters.map((row, index) => h('div', {
          key: index, className: 'sd-card', style: { marginTop: 8, padding: 10 },
        },
        h('div', { className: 'sd-row', style: { gap: 6, alignItems: 'center' } },
          h('span', { className: 'sd-hint' }, `${index + 1}`),
          h('input', {
            className: 'sd-input', style: { flex: 1 }, value: row.title,
            placeholder: '章节名（具体事件/阶段）', disabled: busy,
            onChange: event => patch(index, { title: event.target.value }),
          }),
          h('input', {
            className: 'sd-input', style: { width: 74 }, type: 'number', min: 45, max: 120, value: row.seconds,
            disabled: busy,
            onChange: event => patch(index, { seconds: Number(event.target.value) || 0 }),
          }),
          h('span', { className: 'sd-hint' }, '秒'),
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
            onClick: () => setDraft(prev => ({ ...prev, chapters: prev.chapters.filter((_, i) => i !== index) })),
          }, '删')),
        h('textarea', {
          className: 'sd-input sd-textarea', style: { marginTop: 6, minHeight: 54 },
          value: row.beats.join('\n'), disabled: busy,
          placeholder: '必须讲到的事实，一行一条',
          onChange: event => patch(index, { beats: event.target.value.split('\n') }),
        }))),
        h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
          h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
            onClick: () => setDraft(prev => ({
              ...prev,
              chapters: [...prev.chapters, { title: '', seconds: 90, beats: [] }],
            })),
          }, '+ 添加一章'),
          h('span', { style: { flex: 1 } }),
          h('button', { className: 'sd-btn', type: 'button', disabled: busy, onClick: save }, '保存大纲'),
          h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy, onClick: expand,
          }, '按大纲扩写')),
        (outline.warnings ?? []).length
          ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, outline.warnings.join('；'))
          : null,
        task?.running
          ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, task.message)
          : null,
        confirmReplace
          ? h('div', { className: 'sd-mask', ...maskHandlers(() => setConfirmReplace(false)) },
            h('div', { className: 'sd-dialog', role: 'dialog', 'aria-modal': 'true' },
              h('h3', null, '按大纲扩写？'),
              h('div', { className: 'sd-hint' }, '这会替换现有稿子、配音和分镜图。大纲和已有图片不受影响。'),
              h('div', { className: 'sd-dialog-foot' },
                h('button', {
                  className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                  onClick: () => setConfirmReplace(false),
                }, '取消'),
                h('button', {
                  className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                  onClick: () => {
                    setConfirmReplace(false)
                    onAction('expand', { id: item.id, replace: true }, '正在按大纲扩写…')
                  },
                }, '确认替换'))))
          : null)
    }
```

- [ ] **Step 4: 改 `ScriptPage`**

把整个 `ScriptPage`（约 2337–2368 行）替换为：

```js
    function ScriptPage({ item, data, busy, onAction, onReload, onGoTab }) {
      const long = item.format === 'long'
      const words = item.segments.reduce((sum, row) => sum + String(row.text ?? '').length, 0)
      const estimate = Math.round(words / 4.2)

      if (!item.counts.segments && !long) {
        return h(NeedPrev, {
          text: '还没有稿子。先去「① 选题」定主题并写稿。',
          label: '去选题',
          onGo: () => goTab('idea', onGoTab),
        })
      }

      return h(React.Fragment, null,
        long ? h(OutlineCard, { item, data, disabled: busy, onAction }) : null,
        item.counts.segments
          ? h('div', { className: 'sd-card-block' },
            h('div', { className: 'sd-block-title' }, '分段稿'),
            h('div', { className: 'sd-row', style: { gap: 12, alignItems: 'center' } },
              h('div', { className: 'sd-hint', style: { flex: 1 } },
                `共 ${item.segments.length} 段 · ${words} 字 · 念出来约 ${formatSecs(estimate)}`),
              !long ? h('button', {
                className: 'sd-btn', type: 'button', disabled: busy || Boolean(item.task?.running),
                title: item.task?.running ? '这个项目正在跑任务，等它结束' : undefined,
                onClick: () => onAction('script', { id: item.id }, '正在生成稿件…'),
              }, '生成稿件') : null),
            item.segments.map(seg => h(SegmentCard, {
              key: seg.id, item, seg, mode: 'script', disabled: busy, onAction, onReload,
            })),
            h('div', { className: 'sd-hint', style: { marginTop: 4 } },
              '直接改文字或画面描述，离开输入框就保存。改过文字的段落需要重新配音。'))
          : h('div', { className: 'sd-hint', style: { marginTop: 8 } },
            '大纲确认后点「按大纲扩写」，会按章生成分段稿。'))
    }
```

- [ ] **Step 5: 改阶段提示与默认落页**

`stageHint` 里把 `scripted` 那行换成：

```js
      if (key === 'scripted') {
        if (!n && item.format === 'long' && item.outline) return `大纲 ${item.outline.chapters?.length ?? 0} 章 · 待扩写`
        return n ? `${n} 段 · ${formatSecs(item.totalSecs || 0)}` : '待写稿'
      }
```

`defaultTab` 里在 `return TAB_KEYS.find(...)` 前加：

```js
      if (item.format === 'long' && item.outline && !(item.segments ?? []).length) return 'scripted'
```

`Project` 的 `useEffect`（约 1613 行）里，在现有 `if (had && !running && item.task?.kind === 'script' ...)` 后加：

```js
        if (had && !running && item.task?.kind === 'outline' && !item.task?.error && item.outline) {
          setPicked('scripted')
        }
```

- [ ] **Step 6: 更新 click-smoke 测试**

在 `test/click-smoke.test.js` 的 `data` 里加：

```js
  structures: [
    { id: 'entireHistory', label: '通史压缩', note: '一条时间线讲完' },
    { id: 'ordeal', label: '第二人称流程', note: '跟着你走完一场流程' },
  ],
```

在 `makeItem` 后加：

```js
function makeLongItem() {
  const item = makeItem()
  return {
    ...item,
    format: 'long',
    targetMinutes: 18,
    outline: {
      title: '测试长片',
      angle: '',
      structure: 'entireHistory',
      warnings: [],
      generatedAt: new Date().toISOString(),
      chapters: Array.from({ length: 6 }, (_, i) => ({
        title: `第 ${i + 1} 章`,
        seconds: 90,
        beats: ['事实一'],
      })),
    },
    settings: { format: 'long', structure: 'entireHistory' },
    counts: { ...item.counts, segments: 0, voiced: 0, imaged: 0 },
    segments: [],
  }
}

test('长解说稿子页：大纲卡渲染且按钮不抛错', async () => {
  const { plugin, reset } = loadPlugin({ firstState: 'scripted' })
  reset()
  const handlers = renderCollect({
    type: plugin.__test.Project,
    props: { item: makeLongItem(), data, ...baseProps },
    children: [],
  })
  assert.ok(handlers.some(row => row.label.includes('保存大纲')), '没渲染出大纲保存按钮')
  const failures = []
  for (const { label, handler } of handlers) {
    try {
      await handler({ preventDefault() {}, stopPropagation() {}, target: { value: '' } })
    } catch (err) {
      failures.push(`${label}: ${err?.message ?? err}`)
    }
  }
  assert.deepEqual(failures, [])
})
```

- [ ] **Step 7: 跑客户端冒烟**

Run: `node --test test/click-smoke.test.js`
Expected: PASS（6 阶段 + 长解说 + 阶段跳转）

- [ ] **Step 8: 可选 commit（仅在用户要求时）**

```bash
git add client.js test/click-smoke.test.js
git commit -m "feat(client): editable outline card and structure picker"
```

---

### Task 5: 文档与全量回归

**Files:**
- Modify: `README.md`
- Modify: `docs/DETAIL.md`

- [ ] **Step 1: 更新 README 的长解说段**

在「### 长解说（10–30 分钟，横屏）」里补两点：

```md
- 写稿拆成两步：先点「生成大纲」，在稿子页直接改章节名、秒数和每条 beats；确认后再点「按大纲扩写」。换结构（通史压缩 / 第二人称流程）在新建项目时选。
```

- [ ] **Step 2: 更新 DETAIL 的长解说段**

在「## 长解说（1.3.0）」的列表里补：

```md
0. **大纲可改**：`outline` / `outline/save` / `expand` 三个接口把「出大纲」和「扩写」拆开；大纲按项目 `settings.structure` 走 `src/structures.js` 的模板，P0 有 `entireHistory`（通史压缩）和 `ordeal`（第二人称流程）。
```

- [ ] **Step 3: 跑全量测试**

Run: `npm test`
Expected: 所有测试 PASS。若失败，先修失败项，不要跳过。

- [ ] **Step 4: 手工验收**

1. 新建一个「长解说」项目，结构选「第二人称流程」。
2. 稿子页点「生成大纲」；确认出现 6–10 章、可编辑。
3. 改一章标题和一个 beat，点「保存大纲」；刷新页面，改动还在。
4. 点「按大纲扩写」；确认分段稿生成、阶段条从「稿子」往下走。
5. 再点一次「按大纲扩写」；确认弹出替换确认，不确认时接口返回 409。
6. 新建一个短视频项目，确认没有结构选择、写稿流程不变。

- [ ] **Step 5: 可选 commit（仅在用户要求时）**

```bash
git add README.md docs/DETAIL.md
git commit -m "docs(longform): editable outline and structure templates"
```

---

## Self-Review

- **Spec coverage:** A 的「结构注册表 / 大纲 schema / 三个接口 / 界面 / 校验 / 测试」都有对应任务；B/C 不在本计划，由后续 spec 覆盖。
- **Placeholder scan:** 没有 TBD / TODO；每个代码步骤都有实际代码。
- **Type consistency:** `outline.structure` 是字符串；`structureOf(id)` 返回结构对象；`normalizeStructuredOutline` 返回的 `chapters` 行是 `{ title, seconds, beats }`；`startOutline` / `startExpand` 的返回值与 `generateOutline` / `expandOutline` 一致。
- **Known gap:** `outline/save` 的 warnings 存在 `item.outline.warnings`，界面在卡片底部展示；不阻断保存。这是有意的。

## 实施中的补充（与计划正文的差异）

- `OutlineCard` 增加「重新生成大纲」按钮与确认弹层：spec §5.3 要求「要换结构走重新生成大纲」；接口本来就有 `outline { regenerate: true }`，补上入口。
- `IdeaPage` 的长解说主按钮从「生成稿件」改成「生成大纲 / 去稿子页扩写」：否则从选题页一键写稿会绕过大纲编辑，直接走旧的 `writeLongScript` 一次性路径。
- 大纲卡的单章秒数输入区间改为读 `structure.minSeconds/maxSeconds`，避免 `ordeal` 的 60–120 秒在界面上仍显示 45–120。
