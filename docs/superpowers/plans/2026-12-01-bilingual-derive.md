# 双语派生 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 源项目出完图后，派生一个目标语言的兄弟项目：复制共用分镜与图片，翻译大纲，再按镜写目标语言原生旁白（不是逐句翻译），之后各自配音、渲染、发布。

**Architecture:** 不引入 `locales` 数据模型。派生项目是一个普通 `item`，多三个字段：`derivedFrom`、`derivedMode: 'sharedShots'`、`shotPlan[]`。源项目的 `segments[].shots[]` 被摊平成有序 `shotPlan`，图片复制到新项目；目标语言大纲按索引 1:1 翻译；`derive/write` 按镜写句并每 4 镜打成一个 TTS 段。

**Tech Stack:** Node >=20 ESM、Node test runner、手写 `client.js`、DSH plugin host。

**Spec:** `docs/superpowers/specs/2026-12-01-bilingual-longform-p0-design.md`（§6 工作流 B）

## Global Constraints

- Node >=20，ESM；不引入新依赖。
- 单文件测试：`node --test test/<file>.test.js`；全量：`npm test`。
- 不提交 git，除非用户明确要求。
- 中文注释/界面文案与现有代码一致。
- 源项目与派生项目互不影响：图片是复制，不是软链；删除任一项目不破坏另一个。
- 派生项目**不能**再用普通 `segments` 接口改整段文字；只允许按镜改（`shot-text`），图片保持不变。
- 保留 A 的所有行为；短视频与普通长解说项目不受影响。

---

## 文件结构

- Create `src/derive.js` — 翻译大纲 / 按镜写稿的 prompt 与清洗，纯函数。
- Modify `src/host.js` — `derive` / `derive/write` / `shot-text` 接口，`itemView` 字段，`segments` 守卫。
- Modify `client.js` — 源项目「派生另一语言」入口、派生项目的分镜稿编辑器、语言角标。
- Create `test/derive.test.js` — 纯函数测试。
- Create `test/derive-routes.test.js` — 派生端到端路由测试（fake llm）。
- Modify `test/click-smoke.test.js` — 派生项目界面冒烟。
- Modify `README.md` / `docs/DETAIL.md` — 派生流程说明。

---

### Task 1: `src/derive.js`

**Files:**
- Create: `src/derive.js`
- Create: `test/derive.test.js`

**Interfaces:**
- `buildTranslateSystem(language)` / `buildTranslatePrompt({ outline })` / `normalizeTranslatedOutline(parsed, source, language)`.
- `buildShotWriteSystem(language)` / `buildShotWritePrompt({ chapter, shots, previousTail, language })` / `normalizeShotLines(parsed, shots)`.
- `groupShotsIntoSegments({ shots, chapter, language, size = 4 })` → `segments[]`（带 id/idx 由 host 补；每段最多 4 镜，不跨章）。

- [ ] **Step 1: 写失败测试**

Create `test/derive.test.js`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildShotWritePrompt,
  buildShotWriteSystem,
  buildTranslateSystem,
  groupShotsIntoSegments,
  normalizeShotLines,
  normalizeTranslatedOutline,
} from '../src/derive.js'

const source = {
  title: 'Edo Justice',
  angle: '一场审讯如何运转',
  structure: 'ordeal',
  chapters: [
    { title: 'You Are Taken', seconds: 90, beats: ['a', 'b', 'c'] },
    { title: 'The Cell', seconds: 120, beats: ['d'] },
  ],
}

test('normalizeTranslatedOutline：按索引对齐，章节数/秒数/beats 数以源为准', () => {
  const outline = normalizeTranslatedOutline({
    title: '江户审讯',
    angle: '一套流程怎么运转',
    chapters: [
      { title: '你被带走', seconds: 999, beats: ['甲', '乙', '丙'] },
      { title: '牢房', seconds: 1, beats: ['丁'] },
    ],
  }, source, 'zh')
  assert.equal(outline.title, '江户审讯')
  assert.equal(outline.structure, 'ordeal')
  assert.equal(outline.chapters.length, 2)
  assert.equal(outline.chapters[0].seconds, 90)
  assert.equal(outline.chapters[1].seconds, 120)
  assert.deepEqual(outline.chapters[0].beats, ['甲', '乙', '丙'])
})

test('normalizeTranslatedOutline：缺章/缺 beat 回落源文', () => {
  const outline = normalizeTranslatedOutline({ chapters: [{ title: '你被带走', beats: ['甲'] }] }, source, 'zh')
  assert.equal(outline.chapters[1].title, 'The Cell')
  assert.deepEqual(outline.chapters[0].beats, ['a', 'b', 'c'])
})

test('normalizeShotLines：每镜恰好一句，缺句抛错，多余忽略', () => {
  const shots = [{}, {}, {}]
  assert.deepEqual(
    normalizeShotLines({ lines: [{ shotIdx: 0, text: '甲' }, { shotIdx: 1, text: '乙' }, { shotIdx: 2, text: '丙' }, { shotIdx: 9, text: '多余' }] }, shots),
    ['甲', '乙', '丙'],
  )
  assert.throws(() => normalizeShotLines({ lines: [{ shotIdx: 0, text: '甲' }] }, shots), /没写出来/)
})

test('groupShotsIntoSegments：每段最多 4 镜，不跨章，英文用空格连接', () => {
  const shots = Array.from({ length: 5 }, (_, i) => ({
    text: `line ${i}`, desc: `desc ${i}`, imagePath: `images/s00${i}.png`, imageAt: null, imageSize: null,
  }))
  const zh = groupShotsIntoSegments({ shots, chapter: '章', language: 'zh' })
  assert.equal(zh.length, 2)
  assert.equal(zh[0].shots.length, 4)
  assert.equal(zh[1].shots.length, 1)
  assert.equal(zh[0].text, 'line 0line 1line 2line 3')
  const en = groupShotsIntoSegments({ shots, chapter: 'Chapter', language: 'en' })
  assert.equal(en[0].text, 'line 0 line 1 line 2 line 3')
  assert.equal(en[0].shots[0].imagePath, 'images/s000.png')
})

test('prompt：翻译提到目标语言，写稿带章节/beats/分镜/时长', () => {
  assert.match(buildTranslateSystem('zh'), /中文/)
  assert.match(buildShotWriteSystem('en'), /English/)
  const prompt = buildShotWritePrompt({
    chapter: { title: '牢房', beats: ['b1', 'b2'] },
    shots: [{ desc: 'a cell', targetSeconds: 5 }, { desc: 'a guard', targetSeconds: 4 }],
    previousTail: '上一章结尾',
    language: 'zh',
  })
  assert.match(prompt, /牢房/)
  assert.match(prompt, /b1/)
  assert.match(prompt, /a cell/)
  assert.match(prompt, /5 秒/)
  assert.match(prompt, /上一章结尾/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/derive.test.js`
Expected: FAIL，`Cannot find module '../src/derive.js'`

- [ ] **Step 3: 实现 `src/derive.js`**

```js
// 双语派生：翻译大纲、按共用分镜写目标语言旁白。
// 只做 prompt 与清洗，不读盘、不联网；host 负责建项目、复制图片、落盘。
import { newId } from './store.js'

const TARGET_LABEL = { zh: '中文', en: 'English' }

export function buildTranslateSystem(language) {
  const target = TARGET_LABEL[language] ?? TARGET_LABEL.zh
  return `你是长解说的本地化编辑。把用户给的这份大纲翻译成${target}。
硬要求：
1. 保持章节数量、顺序、每章秒数、每条 beat 的数量完全不变；只翻译，不增删事实。
2. 章节名保持「具体事件/阶段」，不要翻译成空泛的「背景介绍」。
3. 只输出 JSON，不要解释：
{"title":"...","angle":"...","chapters":[{"title":"...","seconds":90,"beats":["...","..."]}]}`
}

export function buildTranslatePrompt({ outline }) {
  return JSON.stringify({
    title: outline?.title ?? '',
    angle: outline?.angle ?? '',
    chapters: (outline?.chapters ?? []).map(row => ({
      title: row.title,
      seconds: row.seconds,
      beats: row.beats ?? [],
    })),
  })
}

/** 翻译清洗：按索引对齐；章节数、秒数、beats 数以源大纲为准，缺的回落源文。 */
export function normalizeTranslatedOutline(parsed, source, language = 'zh') {
  const srcChapters = Array.isArray(source?.chapters) ? source.chapters : []
  const got = Array.isArray(parsed?.chapters) ? parsed.chapters : []
  const chapters = srcChapters.map((src, index) => {
    const row = got[index] ?? {}
    const beats = (Array.isArray(row.beats) ? row.beats : [])
      .map(beat => String(beat ?? '').trim().slice(0, 80))
      .filter(Boolean)
    return {
      title: String(row.title ?? '').trim().slice(0, 40) || src.title,
      seconds: src.seconds,
      beats: beats.length === (src.beats ?? []).length ? beats : src.beats,
    }
  })
  return {
    title: String(parsed?.title ?? '').trim().slice(0, 60) || source?.title || '',
    angle: String(parsed?.angle ?? '').trim().slice(0, 200) || source?.angle || '',
    structure: source?.structure ?? 'entireHistory',
    chapters,
    warnings: source?.warnings ?? [],
    generatedAt: new Date().toISOString(),
    language,
  }
}

export function buildShotWriteSystem(language) {
  const target = TARGET_LABEL[language] ?? TARGET_LABEL.zh
  return `你是长解说的${target}撰稿人。给你一章已经画好的共用分镜，请给每一镜写一句旁白。

硬要求：
1. 每一镜恰好一句，数量与镜头数完全一致；不许合并、拆分或跳过镜头。
2. 不是翻译源语言稿：按${target}的节奏重写，只写这一镜能画出来的内容。
3. 事实只取自这一章的 beats；不新增事实、不编数字。
4. 中文每句 18–28 个汉字；英文每句 10–16 个词；目标时长 3–8 秒。
5. 句子之间靠事实推进，不写「接下来」「让我们看看」这类过场话。
6. 只输出 JSON，不要解释：
{"lines":[{"shotIdx":0,"text":"这一镜的旁白"}]}
shotIdx 是这一批里的序号，从 0 开始。`
}

export function buildShotWritePrompt({ chapter, shots, previousTail, language }) {
  const lines = [`本章：${chapter?.title ?? ''}`]
  if (chapter?.beats?.length) {
    lines.push('必须讲到的事实：')
    for (const beat of chapter.beats) lines.push(`- ${beat}`)
  }
  if (previousTail) lines.push('', `上一章结尾（接住它）：${previousTail}`)
  lines.push('', '共用分镜（按顺序，图已经画好）：')
  ;(shots ?? []).forEach((shot, index) => {
    lines.push(`[${index}] ${shot.desc || '（无描述）'}（目标约 ${shot.targetSeconds ?? 5} 秒）`)
  })
  return lines.join('\n')
}

export function normalizeShotLines(parsed, shots) {
  const rows = Array.isArray(parsed?.lines) ? parsed.lines : []
  const byIdx = new Map()
  for (const row of rows) {
    const idx = Number(row?.shotIdx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= shots.length) continue
    const text = String(row?.text ?? '').trim().slice(0, 240)
    if (text) byIdx.set(idx, text)
  }
  const missing = shots.map((_, idx) => idx).filter(idx => !byIdx.has(idx))
  if (missing.length) {
    throw new Error(`有 ${missing.length} 镜没写出来（第 ${missing.slice(0, 5).join('、')} 镜），重试一次`)
  }
  return shots.map((_, idx) => byIdx.get(idx))
}

/** 每 4 镜打成一个 TTS 段：段是配音单位，镜是画面/字幕单位。不跨章。 */
export function groupShotsIntoSegments({ shots, chapter, language = 'zh', size = 4 }) {
  const joiner = language === 'en' ? ' ' : ''
  const segments = []
  for (let i = 0; i < shots.length; i += size) {
    const group = shots.slice(i, i + size)
    const first = group[0]
    const text = group.map(shot => String(shot.text ?? '').trim()).filter(Boolean).join(joiner)
    segments.push({
      id: newId('seg'),
      text,
      chapter: chapter ?? '',
      imagePrompt: '',
      imagePath: first?.imagePath ?? null,
      imageAt: first?.imageAt ?? null,
      imageSize: first?.imageSize ?? null,
      audioPath: null,
      audioSecs: 0,
      error: null,
      shots: group.map((shot, idx) => ({
        id: newId('shot'),
        idx,
        text: String(shot.text ?? '').trim(),
        prompt: String(shot.desc ?? '').trim(),
        imagePath: shot.imagePath ?? null,
        imageAt: shot.imageAt ?? null,
        imageSize: shot.imageSize ?? null,
        error: null,
      })),
    })
  }
  return segments
}
```

- [ ] **Step 4: 跑测试**

Run: `node --test test/derive.test.js`
Expected: PASS（5 tests）

- [ ] **Step 5: 可选 commit**

```bash
git add src/derive.js test/derive.test.js
git commit -m "feat(derive): add bilingual outline translation and shot-level writing"
```

---

### Task 2: Host 派生接口

**Files:**
- Modify: `src/host.js`
- Create: `test/derive-routes.test.js`

**Interfaces:**
- `POST derive { id, language }` → `{ id: derivedId, task }`；创建兄弟项目、复制图片、建 `shotPlan`、启动 `derive` 任务翻译大纲。
- `POST derive/write { id, replace? }` → 启动 kind `script` 任务，按镜写目标语言稿，生成 `segments`。
- `POST shot-text { id, segId, shotId, text }` → 派生项目按镜改词，重算段文字，清该段音频。
- `itemView` 增加 `language`、`derivedFrom`、`derivedMode`、`shotPlanCount`。
- `segments` 接口对派生项目拒绝整段文字写入。

- [ ] **Step 1: 写失败路由测试**

Create `test/derive-routes.test.js`（fake llm：先返回翻译大纲，再返回 4 镜台词）：

```js
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SOURCE_ID = 'bk_derive_source'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
let home = ''
let server = null
let base = ''
const savedEnv = {}

const sourceChapters = Array.from({ length: 6 }, (_, i) => ({
  title: `第 ${i + 1} 章`, seconds: 90, beats: [`事实 ${i + 1}`, `细节 ${i + 1}`],
}))
const translated = JSON.stringify({
  title: 'Translated Outline',
  angle: 'Angle',
  chapters: sourceChapters.map((row, i) => ({ title: `Chapter ${i + 1}`, seconds: 90, beats: ['Fact A', 'Fact B'] })),
})
const lines = JSON.stringify({
  lines: [
    { shotIdx: 0, text: 'Line zero.' },
    { shotIdx: 1, text: 'Line one.' },
    { shotIdx: 2, text: 'Line two.' },
    { shotIdx: 3, text: 'Line three.' },
  ],
})

function fakeCtx(responses) {
  let call = 0
  return {
    get(name) {
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'fake' }) }
      if (name !== 'llm') return null
      return {
        prepareCall: async () => ({
          config: {},
          stream: async function* () {
            const text = responses[Math.min(call, responses.length - 1)]
            call += 1
            yield { type: 'text-delta', text }
            yield { type: 'finish', reason: { kind: 'stop' } }
          },
        }),
        // GET /state 会调 listEngines；派生测试要能取到状态
        listProviders: async () => [],
        listModels: async () => [],
      }
    },
  }
}

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function waitFor(fn, timeout = 5000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const value = await fn()
    if (value) return value
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new Error('等待超时')
}

async function state() {
  const res = await fetch(base + '/state')
  assert.equal(res.status, 200)
  return res.json()
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-derive-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  const root = join(home, 'sound-picture-desk')
  const project = join(root, 'projects', SOURCE_ID)
  for (const name of ['s001-1.png', 's001-2.png', 's002-1.png', 's002-2.png']) {
    await mkdir(join(project, 'images'), { recursive: true })
    await writeFile(join(project, 'images', name), PNG)
  }
  const now = new Date().toISOString()
  await writeFile(join(root, 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: SOURCE_ID,
      title: '源长片',
      topic: '测试',
      language: 'zh',
      format: 'long',
      targetMinutes: 9,
      settings: { format: 'long', structure: 'entireHistory', visualStyle: 'flatExplain', width: 1920, height: 1080, imageWidth: 2048, imageHeight: 1152 },
      outline: { title: '源长片', angle: '', structure: 'entireHistory', chapters: sourceChapters, warnings: [] },
      createdAt: now, updatedAt: now, log: [],
      segments: [
        { id: 'seg_1', idx: 0, text: '第一段', chapter: '第 1 章', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: 'images/s001-1.png', shots: [
          { id: 'sh1', idx: 0, text: '第一句', prompt: 'a cell', imagePath: 'images/s001-1.png', imageAt: null, imageSize: null, error: null },
          { id: 'sh2', idx: 1, text: '第二句', prompt: 'a guard', imagePath: 'images/s001-2.png', imageAt: null, imageSize: null, error: null },
        ] },
        { id: 'seg_2', idx: 1, text: '第二段', chapter: '第 1 章', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: 'images/s002-1.png', shots: [
          { id: 'sh3', idx: 0, text: '第三句', prompt: 'a door', imagePath: 'images/s002-1.png', imageAt: null, imageSize: null, error: null },
          { id: 'sh4', idx: 1, text: '第四句', prompt: 'a road', imagePath: 'images/s002-2.png', imageAt: null, imageSize: null, error: null },
        ] },
      ],
    }],
  }))
  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const fake = fakeCtx([translated, lines])
  const ctx = {
    webServer,
    connection,
    get: name => (name === 'connection' ? connection : fake.get(name)),
    effect: fn => { const dispose = fn(); return () => { try { dispose?.() } catch {} } },
  }
  host.default.apply(ctx)
  if (!handler) throw new Error('Host 没有注册路由')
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

test('derive：创建兄弟项目、复制图片、翻译大纲', async () => {
  const res = await postJson('/derive', { id: SOURCE_ID, language: 'en' })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(body.id && body.id !== SOURCE_ID)
  const data = await waitFor(async () => {
    const d = await state()
    const item = d.items.find(row => row.id === body.id)
    return item && !item.task?.running ? d : null
  })
  const item = data.items.find(row => row.id === body.id)
  assert.equal(item.language, 'en')
  assert.equal(item.derivedMode, 'sharedShots')
  assert.equal(item.derivedFrom, SOURCE_ID)
  assert.equal(item.shotPlanCount, 4)
  assert.equal(item.outline.title, 'Translated Outline')
  assert.equal(item.outline.chapters.length, 6)
  const img = await fetch(`${base}/media/${body.id}/images/s001-1.png`)
  assert.equal(img.status, 200)
})

test('derive/write：按镜写目标语言稿，每段最多 4 镜', async () => {
  const data = await state()
  const derived = data.items.find(row => row.derivedMode === 'sharedShots')
  assert.ok(derived, '先跑 derive 测试')
  const res = await postJson('/derive/write', { id: derived.id })
  assert.equal(res.status, 200)
  const after = await waitFor(async () => {
    const d = await state()
    const item = d.items.find(row => row.id === derived.id)
    return item && item.counts.segments > 0 && !item.task?.running ? item : null
  })
  assert.equal(after.counts.segments, 1)
  assert.equal(after.segments[0].shots.length, 4)
  assert.match(after.segments[0].text, /Line zero/)
  assert.equal(after.segments[0].shots[0].imagePath, 'images/s001-1.png')
})

test('shot-text：按镜改词，重算段文字并清音频', async () => {
  const data = await state()
  const derived = data.items.find(row => row.derivedMode === 'sharedShots')
  const seg = derived.segments[0]
  const shot = seg.shots[1]
  const res = await postJson('/shot-text', { id: derived.id, segId: seg.id, shotId: shot.id, text: 'Changed line.' })
  assert.equal(res.status, 200)
  const body = await res.json()
  const next = body.item.segments[0]
  assert.match(next.text, /Changed line/)
  assert.equal(next.audioPath, null)
  assert.equal(next.shots[1].imagePath, shot.imagePath)
})

test('segments：派生项目拒绝整段改文字', async () => {
  const data = await state()
  const derived = data.items.find(row => row.derivedMode === 'sharedShots')
  const res = await postJson('/segments', { id: derived.id, segment: { id: derived.segments[0].id, text: '整段改' } })
  assert.equal(res.status, 400)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/derive-routes.test.js`
Expected: FAIL（404 / 没有 derivedMode）

- [ ] **Step 3: 改 `src/host.js`**

3a. import：

```js
import { buildShotWritePrompt, buildShotWriteSystem, buildTranslatePrompt, buildTranslateSystem, groupShotsIntoSegments, normalizeShotLines, normalizeTranslatedOutline } from './derive.js'
```

3b. `itemView` 增加：

```js
    language: item.language === 'en' ? 'en' : 'zh',
    derivedFrom: item.derivedFrom ?? null,
    derivedMode: item.derivedMode ?? null,
    shotPlanCount: Array.isArray(item.shotPlan) ? item.shotPlan.length : 0,
```

3c. 在 `startExpand` 后加派生 helper：

```js
/** 把源项目的 segments[].shots[] 摊平成有序分镜计划。 */
function flattenShotPlan(source) {
  const chapterIndex = new Map((source.outline?.chapters ?? []).map((row, index) => [row.title, index]))
  const rows = []
  for (const seg of source.segments ?? []) {
    const chapter = String(seg.chapter ?? '')
    const chapterIdx = chapterIndex.has(chapter) ? chapterIndex.get(chapter) : 0
    const shots = Array.isArray(seg.shots) && seg.shots.length
      ? seg.shots
      : (seg.imagePath ? [{ imagePath: seg.imagePath, prompt: seg.imagePrompt ?? seg.text ?? '', imageAt: seg.imageAt, imageSize: seg.imageSize }] : [])
    for (const shot of shots) {
      if (!shot.imagePath) continue
      rows.push({
        idx: rows.length,
        imagePath: shot.imagePath,
        desc: String(shot.prompt ?? shot.desc ?? '').slice(0, 300),
        imageAt: shot.imageAt ?? null,
        imageSize: shot.imageSize ?? null,
        chapter,
        chapterIdx,
      })
    }
  }
  const counts = new Map()
  for (const row of rows) counts.set(row.chapterIdx, (counts.get(row.chapterIdx) ?? 0) + 1)
  for (const row of rows) {
    const seconds = Number(source.outline?.chapters?.[row.chapterIdx]?.seconds) || 90
    const count = counts.get(row.chapterIdx) || 1
    row.targetSeconds = Math.max(3, Math.min(8, Math.round(seconds / count)))
  }
  return rows
}

/** 创建兄弟项目、复制图片、摊平分镜，再启动大纲翻译任务。 */
async function startDerive(ctx, store, sourceId, targetLanguage) {
  const state = await store.read()
  const source = findItem(state, sourceId)
  const sourceLanguage = source.language === 'en' ? 'en' : 'zh'
  const target = targetLanguage === 'en' ? 'en' : 'zh'
  const isLong = source.format === 'long' || source.settings?.format === 'long'
  if (!isLong) throw Object.assign(new Error('只有长解说可以派生'), { status: 400 })
  if (source.derivedMode) throw Object.assign(new Error('派生项目不能再派生'), { status: 400 })
  if (!source.outline?.chapters?.length) throw Object.assign(new Error('先生成大纲再派生'), { status: 400 })
  if (target === sourceLanguage) throw Object.assign(new Error('目标语言和源项目相同'), { status: 400 })
  assertNotBusy(sourceId)
  const plan = flattenShotPlan(source)
  if (!plan.length) throw Object.assign(new Error('源项目还没有分镜'), { status: 400 })
  if (plan.some(row => !row.imagePath)) throw Object.assign(new Error('先把所有分镜图出完再派生'), { status: 400 })

  const now = new Date().toISOString()
  const item = {
    id: newId('bk'),
    title: `${source.title} · ${target === 'en' ? 'EN' : '中文'}`,
    topic: source.topic,
    language: target,
    settings: { ...(source.settings ?? {}), format: 'long', shotMode: 'sentence' },
    rawText: source.rawText,
    angle: source.angle ?? '',
    format: 'long',
    targetMinutes: source.targetMinutes ?? 18,
    createdAt: now,
    updatedAt: now,
    segments: [],
    outline: source.outline,
    shotPlan: plan,
    derivedFrom: source.id,
    derivedMode: 'sharedShots',
    render: null,
    references: source.references ?? [],
    model: source.model ?? null,
    log: [{ at: now, text: `从《${source.title}》派生：${target === 'en' ? '英文版' : '中文版'}` }],
  }
  await store.mutate(draft => {
    draft.items.unshift(item)
    return null
  })
  try {
    const sourceDirs = await store.ensureItemDirs(sourceId)
    const targetDirs = await store.ensureItemDirs(item.id)
    for (const row of plan) {
      const rel = String(row.imagePath).replace(/^images\//, '')
      await copyFile(join(sourceDirs.images, rel), join(targetDirs.images, rel))
    }
  } catch (err) {
    await store.mutate(draft => {
      draft.items = draft.items.filter(row => row.id !== item.id)
      return null
    }).catch(() => {})
    await rm(store.itemDir(item.id), { recursive: true, force: true }).catch(() => {})
    throw new Error(`复制分镜图失败：${err?.message ?? err}`)
  }

  const task = startTask(item.id, 'derive', 1, async ({ report, signal }) => {
    report(0, '正在翻译大纲…', 1)
    const call = await callModel(ctx, {
      system: buildTranslateSystem(target),
      user: buildTranslatePrompt({ outline: source.outline }),
      maxTokens: 6000,
      signal,
      route: item.model ?? null,
      onProgress: ({ reasoning, text }) => {
        if (text > 0) report(0, `正在翻译大纲（已 ${text} 字）`, 1)
        else if (reasoning > 0) report(0, `模型在推演（已想 ${reasoning} 字）`, 1)
      },
    })
    const outline = normalizeTranslatedOutline(extractJson(call.text), source.outline, target)
    await store.mutate(draft => {
      const targetItem = findItem(draft, item.id)
      targetItem.outline = outline
      targetItem.title = outline.title || targetItem.title
      targetItem.updatedAt = new Date().toISOString()
      targetItem.log.push({ at: new Date().toISOString(), text: `大纲翻译：${outline.chapters.length} 章` })
      return null
    })
    report(1, '大纲翻译好了')
    return { chapters: outline.chapters.length }
  })
  return { id: item.id, task }
}

/** 按共用分镜逐镜写目标语言旁白；每 4 镜打一个 TTS 段。 */
async function startDeriveWrite(ctx, store, itemId, replace) {
  const state = await store.read()
  const item = findItem(state, itemId)
  if (item.derivedMode !== 'sharedShots') throw Object.assign(new Error('这个项目不是派生项目'), { status: 400 })
  if (!Array.isArray(item.shotPlan) || !item.shotPlan.length) throw Object.assign(new Error('共用分镜是空的'), { status: 400 })
  if (!item.outline?.chapters?.length) throw Object.assign(new Error('目标语言大纲还没准备好'), { status: 400 })
  if (item.segments?.length && !replace) {
    throw Object.assign(new Error('重新写稿会替换现有目标语言稿；确认后重试'), { status: 409 })
  }
  const language = item.language === 'en' ? 'en' : 'zh'
  return startTask(itemId, 'script', 1, async ({ report, signal }) => {
    const plan = item.shotPlan.map(row => ({ ...row }))
    const byChapter = new Map()
    for (const row of plan) {
      const idx = Number.isInteger(row.chapterIdx) ? row.chapterIdx : 0
      if (!byChapter.has(idx)) byChapter.set(idx, [])
      byChapter.get(idx).push(row)
    }
    const segments = []
    let tail = ''
    let done = 0
    const total = plan.length
    for (const [chapterIdx, shots] of [...byChapter.entries()].sort((a, b) => a[0] - b[0])) {
      const chapter = item.outline.chapters[chapterIdx] ?? { title: '', beats: [] }
      for (let i = 0; i < shots.length; i += 12) {
        if (signal.aborted) throw new Error('已停止')
        const batch = shots.slice(i, i + 12)
        report(done, `正在写第 ${chapterIdx + 1} 章（${done}/${total} 镜）`, total)
        const call = await callModel(ctx, {
          system: buildShotWriteSystem(language),
          user: buildShotWritePrompt({ chapter, shots: batch, previousTail: tail, language }),
          maxTokens: Math.min(6000, 800 + batch.length * 160),
          signal,
          route: item.model ?? null,
          onProgress: ({ text }) => {
            if (text > 0) report(done, `正在写正文（已 ${text} 字）`, total)
          },
        })
        const lines = normalizeShotLines(extractJson(call.text), batch)
        batch.forEach((shot, index) => { shot.text = lines[index] })
        done += batch.length
        report(done, `已写 ${done}/${total} 镜`, total)
      }
      segments.push(...groupShotsIntoSegments({ shots, chapter: chapter.title, language }))
      tail = segments[segments.length - 1]?.text?.slice(-80) ?? ''
    }
    if (!segments.length) throw new Error('没有写出任何分段')
    segments.forEach((seg, index) => { seg.idx = index })
    await store.mutate(draft => {
      const target = findItem(draft, itemId)
      target.segments = segments
      target.shotPlan = plan
      target.title = target.outline?.title || target.title
      target.render = null
      target.updatedAt = new Date().toISOString()
      target.log.push({ at: new Date().toISOString(), text: `按镜写稿：${plan.length} 镜 / ${segments.length} 段` })
      return segments.length
    })
    report(1, '按镜稿写好了')
    return { segments: segments.length }
  })
}
```

3d. 在 POST switch 里加：

```js
    case 'derive': {
      const id = String(body.id ?? '')
      await store.read()
      const result = await startDerive(ctx, store, id, body.language === 'en' ? 'en' : 'zh')
      return json(res, 200, { id: result.id, task: publicTask(result.id), started: Boolean(result.task) })
    }
    case 'derive/write': {
      const id = String(body.id ?? '')
      await store.read()
      const task = await startDeriveWrite(ctx, store, id, body.replace === true)
      return json(res, 200, { task: publicTask(id) ?? { kind: 'script', running: true }, started: Boolean(task) })
    }
    case 'shot-text': {
      const id = String(body.id ?? '')
      assertNotBusy(id)
      const segId = String(body.segId ?? '')
      const shotId = String(body.shotId ?? '')
      const text = String(body.text ?? '').trim()
      if (!text) throw Object.assign(new Error('旁白不能为空'), { status: 400 })
      const { state } = await store.mutate(draft => {
        const target = findItem(draft, id)
        if (target.derivedMode !== 'sharedShots') throw Object.assign(new Error('这个项目不是派生项目'), { status: 400 })
        const seg = target.segments.find(row => row.id === segId)
        if (!seg) throw Object.assign(new Error('找不到这一段'), { status: 404 })
        const shot = (seg.shots ?? []).find(row => row.id === shotId)
        if (!shot) throw Object.assign(new Error('找不到这一镜'), { status: 404 })
        shot.text = text.slice(0, 240)
        const joiner = target.language === 'en' ? ' ' : ''
        seg.text = seg.shots.map(row => String(row.text ?? '').trim()).filter(Boolean).join(joiner)
        seg.audioPath = null
        seg.audioSecs = 0
        target.render = null
        target.updatedAt = new Date().toISOString()
        return null
      })
      return json(res, 200, { item: itemView(findItem(state, id)) })
    }
```

3e. `segments` 守卫：在 `case 'segments':` 的 `assertNotBusy(id)` 后加：

```js
      const current = findItem(await store.read(), id)
      if (current.derivedMode === 'sharedShots') {
        const writesText = (body.segment && Object.prototype.hasOwnProperty.call(body.segment, 'text')) || Array.isArray(body.segments)
        if (writesText) throw Object.assign(new Error('派生项目按镜改词，请用分镜稿编辑器'), { status: 400 })
      }
```

- [ ] **Step 4: 跑派生路由测试**

Run: `node --test test/derive-routes.test.js`
Expected: PASS（4 tests）

- [ ] **Step 5: 跑 Host 回归**

Run: `node --test test/host-routes.test.js test/outline-routes.test.js test/derive-routes.test.js`
Expected: PASS

- [ ] **Step 6: 可选 commit**

```bash
git add src/host.js test/derive-routes.test.js
git commit -m "feat(derive): add bilingual derive routes"
```

---

### Task 3: 派生界面

**Files:**
- Modify: `client.js`
- Modify: `test/click-smoke.test.js`

**Interfaces:**
- `itemView` 已有 `language` / `derivedFrom` / `derivedMode` / `shotPlanCount`。
- 源项目头部「派生英文版 / 派生中文版」按钮；成功后跳到新项目。
- 派生项目的稿子页是 `DerivedScriptPage`：大纲卡（只保存，不扩写）+ 每镜缩略图 + 每镜一句可改。
- 项目卡片显示 `EN` / `中` 角标。

- [ ] **Step 1: 加派生分镜稿组件**

在 `OutlineCard` 前加 `DerivedShotRow`，在 `ScriptPage` 前加 `DerivedScriptPage`：

```js
    function DerivedShotRow({ item, seg, shot, disabled, onReload }) {
      const [text, setText] = useState(shot.text ?? '')
      const [saving, setSaving] = useState(false)
      const [error, setError] = useState(null)
      useEffect(() => { setText(shot.text ?? '') }, [shot.id, shot.text])
      const save = async () => {
        const next = text.trim()
        if (!next || next === String(shot.text ?? '').trim()) return
        setSaving(true)
        setError(null)
        try {
          await post('shot-text', { id: item.id, segId: seg.id, shotId: shot.id, text: next })
          await onReload()
        } catch (err) {
          setError(err.message)
        } finally {
          setSaving(false)
        }
      }
      return h('div', { className: 'sd-row', style: { gap: 8, alignItems: 'flex-start', marginTop: 8 } },
        h('img', {
          src: mediaUrl(item.id, shot.imagePath, shot.imageAt ? Date.parse(shot.imageAt) : undefined),
          alt: '', style: { width: 104, borderRadius: 6, flex: '0 0 auto' },
        }),
        h('div', { style: { flex: 1 } },
          h('textarea', {
            className: 'sd-text', rows: 2, value: text, disabled: disabled || saving,
            onChange: event => setText(event.target.value),
            onBlur: save,
          }),
          h('div', { className: 'sd-hint' }, error ? `保存失败：${error}` : saving ? '保存中…' : '离开输入框自动保存')))
    }

    function DerivedScriptPage({ item, data, busy, onAction, onReload }) {
      const task = item.task
      const running = Boolean(task?.running)
      const source = (data.items ?? []).find(row => row.id === item.derivedFrom)
      const hasSegments = item.counts.segments > 0
      const [confirmWrite, setConfirmWrite] = useState(false)
      const write = () => {
        if (hasSegments) { setConfirmWrite(true); return }
        onAction('derive/write', { id: item.id }, '正在按镜写稿…')
      }
      return h(React.Fragment, null,
        h(OutlineCard, { item, data, disabled: busy, onAction, derived: true }),
        h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '派生稿 · 共用分镜'),
          h('div', { className: 'sd-hint' },
            `从《${source?.title ?? item.derivedFrom}》派生 · ${item.shotPlanCount || 0} 镜 · 目标语言 ${item.language === 'en' ? 'English' : '中文'}`),
          h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
            h('button', {
              className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy || running, onClick: write,
            }, hasSegments ? '重新按镜写稿' : '按镜写稿'),
            h('span', { className: 'sd-hint' },
              hasSegments ? '每镜一句，改词不会动图片' : '按共用分镜逐镜写目标语言旁白')),
          hasSegments
            ? item.segments.map(seg => h('div', { key: seg.id, className: 'sd-card-block', style: { marginTop: 10 } },
              h('div', { className: 'sd-block-title' }, seg.chapter || `第 ${seg.idx + 1} 段`),
              (seg.shots ?? []).map(shot => h(DerivedShotRow, {
                key: shot.id, item, seg, shot, disabled: busy || running, onReload,
              }))))
            : h('div', { className: 'sd-hint', style: { marginTop: 8 } },
              '还没有目标语言稿。点「按镜写稿」生成，每镜一句。'),
          confirmWrite
            ? h('div', { className: 'sd-mask', ...maskHandlers(() => setConfirmWrite(false)) },
              h('div', { className: 'sd-dialog', role: 'dialog', 'aria-modal': 'true' },
                h('h3', null, '重新按镜写稿？'),
                h('div', { className: 'sd-hint' }, '这会替换现有目标语言稿和配音；共用图片不受影响。'),
                h('div', { className: 'sd-dialog-foot' },
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                    onClick: () => setConfirmWrite(false),
                  }, '取消'),
                  h('button', {
                    className: 'sd-btn', 'data-kind': 'primary', type: 'button',
                    onClick: () => {
                      setConfirmWrite(false)
                      onAction('derive/write', { id: item.id, replace: true }, '正在重新按镜写稿…')
                    },
                  }, '确认替换'))))
            : null))
    }
```

- [ ] **Step 2: `OutlineCard` 支持派生项目**

把签名改成：

```js
    function OutlineCard({ item, data, disabled, onAction, derived = false }) {
```

无大纲时，派生项目不显示「生成大纲」：

```js
      if (!outline) {
        return h('div', { className: 'sd-card-block' },
          h('div', { className: 'sd-block-title' }, '大纲'),
          h('div', { className: 'sd-hint' },
            derived ? '派生任务还没写出目标语言大纲。等任务完成，或回源项目重新派生。'
              : `结构：${structure.label} · ${structure.note ?? ''}`),
          !derived ? h('div', { className: 'sd-row', style: { gap: 8, marginTop: 8 } },
            h('button', {
              className: 'sd-btn', type: 'button', disabled: busy,
              onClick: () => onAction('outline', { id: item.id }, '正在搭大纲…'),
            }, task?.running && task.kind === 'outline' ? '正在搭大纲…' : '生成大纲')) : null,
          task?.running && task.kind === 'outline'
            ? h('div', { className: 'sd-hint', style: { marginTop: 6 } }, task.message)
            : null)
      }
```

底部按钮：派生项目隐藏「重新生成大纲 / 按大纲扩写」，只留「保存大纲」：

```js
          h('span', { style: { flex: 1 } }),
          !derived ? h('button', {
            className: 'sd-btn', 'data-kind': 'ghost', type: 'button', disabled: busy,
            onClick: () => setConfirmRegenerate(true),
          }, '重新生成大纲') : null,
          h('button', { className: 'sd-btn', type: 'button', disabled: busy, onClick: save }, '保存大纲'),
          !derived ? h('button', {
            className: 'sd-btn', 'data-kind': 'primary', type: 'button', disabled: busy, onClick: expand,
          }, '按大纲扩写') : null),
```

- [ ] **Step 3: `ScriptPage` 分支**

在 `ScriptPage` 开头加：

```js
      if (item.derivedMode === 'sharedShots') {
        return h(DerivedScriptPage, { item, data, busy, onAction, onReload })
      }
```

- [ ] **Step 4: 源项目派生按钮**

`Project` 签名加 `onOpenItem`：

```js
    function Project({ item, data, busy, notice, onAction, onReload, onSettings, onOpenItem }) {
```

在 `Project` 里加状态和函数：

```js
      const [deriving, setDeriving] = useState(false)
      const [deriveError, setDeriveError] = useState(null)
      const targetLanguage = item.language === 'en' ? 'zh' : 'en'
      const canDerive = item.format === 'long' && item.outline && !item.derivedMode
        && item.counts.imageTotal > 0 && item.counts.imageDone >= item.counts.imageTotal
      const derive = async () => {
        setDeriving(true)
        setDeriveError(null)
        try {
          const result = await post('derive', { id: item.id, language: targetLanguage })
          await onReload()
          if (result?.id) onOpenItem?.(result.id)
        } catch (err) {
          setDeriveError(err.message)
        } finally {
          setDeriving(false)
        }
      }
```

在头部按钮区（「体检」与「发布」之间）加：

```js
            item.format === 'long' && !item.derivedMode
              ? h('button', {
                className: 'sd-btn', 'data-kind': 'ghost', type: 'button',
                disabled: !canDerive || busy || running || deriving,
                title: canDerive ? '复制共用分镜和图片，派生另一语言版本' : '长解说出完图后才能派生',
                onClick: derive,
              }, deriving ? '派生中…' : targetLanguage === 'en' ? '派生英文版' : '派生中文版')
              : null,
```

在 `notice` 旁渲染 `deriveError`：

```js
          deriveError ? h('div', { className: 'sd-error' }, deriveError) : null,
```

在 App 的 `Project` 调用处加 `onOpenItem: openItem`。

- [ ] **Step 5: 项目卡片语言角标**

`ProjectCard` 的标题行改成：

```js
            h('b', null, item.title || '未命名',
              item.language === 'en' ? h('span', { className: 'sd-tag', style: { marginLeft: 6 } }, 'EN')
                : item.language === 'zh' ? h('span', { className: 'sd-tag', style: { marginLeft: 6 } }, '中') : null),
```

- [ ] **Step 6: 更新 click-smoke**

`data` 里已有 `structures`。在 `makeLongItem` 后加：

```js
function makeDerivedItem() {
  const item = makeLongItem()
  return {
    ...item,
    language: 'en',
    derivedFrom: 'bk_source',
    derivedMode: 'sharedShots',
    shotPlanCount: 2,
    counts: { ...item.counts, segments: 1, voiced: 0, imaged: 1, imageTotal: 2, imageDone: 2 },
    segments: [{
      id: 'seg_d1', idx: 0, text: 'Line one. Line two.', imagePrompt: '',
      imagePath: 'images/s001-1.png', imageAt: null, imageLocked: false, candidates: [], audioPath: null, audioSecs: 0, lastPrompt: null, imageSize: null, error: null,
      shots: [
        { id: 'sh_d1', idx: 0, text: 'Line one.', prompt: 'a cell', imagePath: 'images/s001-1.png', imageAt: null, imageSize: null, error: null },
        { id: 'sh_d2', idx: 1, text: 'Line two.', prompt: 'a guard', imagePath: 'images/s001-2.png', imageAt: null, imageSize: null, error: null },
      ],
    }],
  }
}

test('派生项目稿子页：共用分镜编辑器渲染且按钮不抛错', async () => {
  const { plugin, reset } = loadPlugin({ firstState: 'scripted' })
  reset()
  const handlers = renderCollect({
    type: plugin.__test.Project,
    props: { item: makeDerivedItem(), data, ...baseProps },
    children: [],
  })
  assert.ok(handlers.some(row => row.label.includes('按镜写稿') || row.label.includes('重新按镜写稿')))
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
Expected: PASS（10 tests）

- [ ] **Step 8: 可选 commit**

```bash
git add client.js test/click-smoke.test.js
git commit -m "feat(client): bilingual derive entry and shot-level editor"
```

---

### Task 4: 文档与全量回归

- [ ] **Step 1: README 长解说段补派生**

```md
- 一个长解说出完图后，可以点「派生英文版 / 派生中文版」：复制共用分镜和图片，翻译大纲，再按镜写目标语言旁白（不是逐句翻译）。派生项目的稿子页每镜一句，改词只重配这一段的音，不动图片。
```

- [ ] **Step 2: DETAIL 补 B**

```md
## 双语派生（P0-B）

源项目必须有 `outline` 且所有 `segments[].shots[].imagePath` 都已出图。`derive` 创建兄弟项目（`derivedFrom` / `derivedMode: 'sharedShots'` / `shotPlan[]`），复制图片，启动 `derive` 任务按索引 1:1 翻译大纲。`derive/write` 按 `shotPlan` 逐镜写目标语言旁白，每 4 镜打成一个 TTS 段；`shot-text` 允许按镜改词，重算段文字并清该段音频。派生项目拒绝 `segments` 的整段文字写入，避免把共用分镜清掉。
```

- [ ] **Step 3: 全量测试**

Run: `npm test`
Expected: 所有测试 PASS。

- [ ] **Step 4: 手工验收**

1. 打开一个已出完图的长解说项目，点头部「派生英文版/中文版」。
2. 确认新项目出现、图片已复制、任务条显示「正在翻译大纲…」。
3. 翻译完成后，稿子页显示大纲卡（只读结构 + 可改章节）和「按镜写稿」。
4. 点「按镜写稿」，确认每镜一行、图片不变。
5. 改一镜文字，离开输入框；确认只清该段音频、图片仍在。
6. 回源项目，确认源项目的稿子和图片没变。

- [ ] **Step 5: 可选 commit**

```bash
git add README.md docs/DETAIL.md
git commit -m "docs(derive): bilingual derive workflow"
```
