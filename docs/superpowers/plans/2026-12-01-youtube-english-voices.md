# YouTube 发布 + 英文声线 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 长解说项目能生成 YouTube 发布包（标题/描述/标签/章节/1280×720 缩略图/AI 披露），英文项目能用 MiniMax 英文声线或自定义 voice id。

**Architecture:** 发布平台按项目体裁分流：短视频仍是小红书/X，长解说只出 YouTube。`publish.json` 增加 `coverYoutube` 和 `variants.youtube`；章节时间戳由 `chapterTimeline` 从真实成片时间轴生成，模型只写描述正文，不写时间戳。英文声线加在 `src/tts.js`，界面按项目语言切换声线列表，并保留自定义 voice id。

**Tech Stack:** Node >=20 ESM、Node test runner、手写 `client.js`、ffmpeg（缩略图）。

**Spec:** `docs/superpowers/specs/2026-12-01-bilingual-longform-p0-design.md`（§7 工作流 C）

## Global Constraints

- Node >=20，ESM；不引入新依赖。
- 单文件测试：`node --test test/<file>.test.js`；全量：`npm test`。
- 不提交 git，除非用户明确要求。
- 短视频（小红书/X）行为不变；长解说只出 YouTube。
- 章节时间戳必须复用 `segmentSpan`、转场 overlap、片头/封面 offset；模型不编时间戳。
- 英文声线只写官方确认过的 MiniMax voice_id；所有平台保留「自定义 voice id」。

---

## 文件结构

- Modify `src/publish/rules.js` — YouTube 平台、按体裁选平台、章节/描述/校验。
- Modify `src/timing.js` — `chapterTimeline` + `formatTimestamp`。
- Modify `src/publish/copy.js` — YouTube 文案形状与 prompt。
- Modify `src/publish/export.js` — `youtube/` 子目录、chapters.txt、thumbnail、SRT。
- Modify `src/host.js` — `platformsFor`、publishView/checks/generate/save/cover/export、YouTube 缩略图。
- Modify `src/tts.js` — 英文 MiniMax 声线、自定义 voice id、`language_boost`。
- Modify `client.js` — YouTube 发布页、缩略图卡、声线列表按语言切换、自定义 voice id。
- Modify tests: `test/publish.test.js`、`test/publish-checks.test.js`、`test/publish-export.test.js`、`test/copy.test.js`、`test/tts.test.js`、`test/click-smoke.test.js`；新增 `test/youtube-timeline.test.js`。
- Modify `README.md` / `docs/DETAIL.md`。

---

### Task 1: 规则、章节时间轴、文案

**Files:**
- Modify: `src/publish/rules.js`
- Modify: `src/timing.js`
- Modify: `src/publish/copy.js`
- Create: `test/youtube-timeline.test.js`
- Modify: `test/publish.test.js` / `test/copy.test.js`

**Interfaces:**
- `PLATFORM_ORDER = ['xiaohongshu','x','youtube']`、`DEFAULT_TARGETS = ['xiaohongshu','x']`
- `platformsForFormat(format)` → 短视频 `['xiaohongshu','x']`，长解说 `['youtube']`
- `normalizeTargets(value, allowed = DEFAULT_TARGETS)`
- `formatTimestamp(seconds)`、`youtubeDescription(variant, { chapters, language })`
- `countVariant('youtube', variant, { chapters, language })`
- `validateCopy('youtube', variant, { chapters, videoSecs })`
- `chapterTimeline(segments, outline, { overlap, offset })`

- [ ] **Step 1: 写章节时间轴测试**

Create `test/youtube-timeline.test.js`:

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { chapterTimeline, formatTimestamp } from '../src/timing.js'

test('formatTimestamp：分秒与时分秒', () => {
  assert.equal(formatTimestamp(0), '0:00')
  assert.equal(formatTimestamp(65), '1:05')
  assert.equal(formatTimestamp(3661), '1:01:01')
})

test('chapterTimeline：按段累加，章节起点落在首段', () => {
  const segments = [
    { chapter: '第一章', audioSecs: 10 },
    { chapter: '第一章', audioSecs: 10 },
    { chapter: '第二章', audioSecs: 20 },
  ]
  const rows = chapterTimeline(segments, null, { overlap: 0, offset: 0 })
  assert.deepEqual(rows, [
    { title: '第一章', start: 0 },
    { title: '第二章', start: 20.5 },
  ])
})

test('chapterTimeline：片头/封面后补一条 Intro 00:00', () => {
  const rows = chapterTimeline([{ chapter: '第一章', audioSecs: 10 }], null, { offset: 3.8 })
  assert.equal(rows[0].title, 'Intro')
  assert.equal(rows[0].start, 0)
  assert.equal(rows[1].start, 3.8)
})
```

- [ ] **Step 2: 实现 `src/timing.js`**

在文件顶部加：

```js
import { segmentSpan } from './render.js'
```

追加：

```js
export function formatTimestamp(value) {
  const total = Math.max(0, Math.round(Number(value) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}

/**
 * 成片章节时间轴：必须和 layoutCues 用同一套 segmentSpan / overlap / offset。
 * 第一段所属章节的起点是 0（有片头/封面时补一条 Intro 0:00）。
 */
export function chapterTimeline(segments, outline, { overlap = 0, offset = 0 } = {}) {
  const rows = []
  let cursor = offset
  let last = null
  for (const seg of segments ?? []) {
    const title = String(seg.chapter ?? '').trim() || String(outline?.chapters?.[rows.length]?.title ?? '').trim()
    if (title && title !== last) {
      rows.push({ title, start: Math.max(0, cursor) })
      last = title
    }
    cursor += segmentSpan(seg.audioSecs) - overlap
  }
  if (rows.length && rows[0].start > 0.5) rows.unshift({ title: 'Intro', start: 0 })
  return rows
}
```

- [ ] **Step 3: 改 `src/publish/rules.js`**

3a. 平台与默认值：

```js
export const RULE_VERSION = '2026-12-01'
export const PLATFORM_ORDER = ['xiaohongshu', 'x', 'youtube']
export const DEFAULT_TARGETS = ['xiaohongshu', 'x']

export function platformsForFormat(format) {
  return format === 'long' ? ['youtube'] : [...DEFAULT_TARGETS]
}
```

3b. `PLATFORMS` 加 youtube：

```js
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    composeUrl: 'https://studio.youtube.com/',
    summary: '16:9 长解说 · 标题 ≤100 字符 · 描述 ≤5000 字符 · 缩略图 1280×720 · 章节 ≥3 条',
    video: { width: 1920, height: 1080, ratio: '16:9', maxSecs: 12 * 3600, maxBytes: 256 * 1024 ** 3 },
    cover: { width: 1280, height: 720, ratio: '16:9' },
    title: { max: 100 },
    description: { max: 5000 },
    tags: { max: 15, maxChars: 500, recommended: '建议 3–15 个' },
    chapters: { min: 3, minSeconds: 10 },
  },
```

3c. `formatTimestamp`（与 timing 同口径，rules 内单独实现避免依赖）：

```js
export function formatTimestamp(value) {
  const total = Math.max(0, Math.round(Number(value) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`
}
```

3d. 描述与计数：

```js
export function youtubeDescription(variant = {}, { chapters = [], language = 'zh' } = {}) {
  const body = String(variant.description ?? '').trim()
  const chapterText = chapters.length
    ? chapters.map(row => `${formatTimestamp(row.start)} ${row.title}`).join('\n')
    : ''
  const disclosure = variant.alteredContent
    ? (language === 'en'
      ? 'This video was made with AI-generated visuals and narration.'
      : '本视频的画面与旁白由 AI 生成。')
    : ''
  return [
    body,
    chapterText ? (language === 'en' ? 'Chapters' : '章节目录') + '\n' + chapterText : '',
    disclosure,
  ].filter(Boolean).join('\n\n')
}
```

3e. `countVariant` 加 youtube 分支：

```js
  if (platformId === 'youtube') {
    const chapters = options.chapters ?? []
    return {
      title: [...String(variant.title ?? '')].length,
      description: [...youtubeDescription(variant, options)].length,
      tags: Array.isArray(variant.tags) ? variant.tags.filter(tag => String(tag).trim()).length : 0,
      tagChars: (Array.isArray(variant.tags) ? variant.tags : []).join(',').length,
      chapters: chapters.length,
    }
  }
```

- `countVariant` 签名改为 `export function countVariant(platformId, variant = {}, options = {}) { ... }`。

3f. `validateCopy` 加 youtube 分支（标题/描述/标签阻断，章节只提醒）：

```js
  if (platformId === 'youtube') {
    const title = String(variant.title ?? '').trim()
    const description = youtubeDescription(variant, options)
    const tags = Array.isArray(variant.tags) ? variant.tags.map(tag => String(tag).trim()).filter(Boolean) : []
    const titleLen = [...title].length
    const descriptionLen = [...description].length
    const tagChars = tags.join(',').length
    const chapters = options.chapters ?? []
    if (!title) checks.push(row('title', 'YouTube 标题', 'error', '还没填', '写一个 100 字符以内的标题'))
    else if (titleLen > platform.title.max) checks.push(row('title', 'YouTube 标题', 'error', `${titleLen}/${platform.title.max} 字符`, `删掉 ${titleLen - platform.title.max} 个字符`))
    else checks.push(row('title', 'YouTube 标题', 'ok', `${titleLen}/${platform.title.max} 字符`))
    if (!description) checks.push(row('description', 'YouTube 描述', 'error', '还没填', '写 300–800 字描述'))
    else if (descriptionLen > platform.description.max) checks.push(row('description', 'YouTube 描述', 'error', `${descriptionLen}/${platform.description.max} 字符`, `删掉 ${descriptionLen - platform.description.max} 个字符`))
    else checks.push(row('description', 'YouTube 描述', 'ok', `${descriptionLen}/${platform.description.max} 字符`))
    if (tags.length > platform.tags.max) checks.push(row('tags', 'YouTube 标签', 'error', `${tags.length}/${platform.tags.max} 个`, '删掉多余标签'))
    else if (tags.length < 3) checks.push(row('tags', 'YouTube 标签', 'warn', `${tags.length}/${platform.tags.max} 个`, '建议至少 3 个'))
    else checks.push(row('tags', 'YouTube 标签', 'ok', `${tags.length}/${platform.tags.max} 个`))
    if (tagChars > platform.tags.maxChars) checks.push(row('tag-chars', 'YouTube 标签长度', 'error', `${tagChars}/${platform.tags.maxChars} 字符`, '删短标签'))
    if (chapters.length < platform.chapters.min) {
      checks.push(row('chapters', 'YouTube 章节', 'warn', `${chapters.length} 条`, '少于 3 条，YouTube 不会显示章节'))
    } else if (!chapters.length || chapters[0].start > 0.5) {
      checks.push(row('chapters', 'YouTube 章节', 'warn', '第一条不是 0:00', '把第一条对到片头'))
    } else {
      checks.push(row('chapters', 'YouTube 章节', 'ok', `${chapters.length} 条`))
    }
    return checks
  }
```

- `validateCopy` 签名改为 `export function validateCopy(platformId, variant = {}, options = {})`。

3g. `normalizeTargets` 加 allowed：

```js
export function normalizeTargets(value, allowed = DEFAULT_TARGETS) {
  const list = Array.isArray(value) ? value.map(String) : []
  const pool = Array.isArray(allowed) && allowed.length ? allowed : DEFAULT_TARGETS
  const hit = pool.filter(id => list.includes(id))
  return hit.length ? hit : [...pool]
}
```

3h. `emptyVariant` / `variantIsEmpty` / `sanitizeVariant` / `composeCopy` 加 youtube：

```js
export function emptyVariant(platformId) {
  if (platformId === 'xiaohongshu') return { title: '', body: '', tags: [], comment: '' }
  if (platformId === 'youtube') return { title: '', description: '', tags: [], alteredContent: true }
  return { text: '', posts: [] }
}
```

```js
export function variantIsEmpty(platformId, variant = {}) {
  if (platformId === 'x') return xPosts(variant).every(post => !String(post).trim())
  if (platformId === 'youtube') return !String(variant.title ?? '').trim() && !String(variant.description ?? '').trim()
  return !String(variant.title ?? '').trim() && !String(variant.body ?? '').trim()
}
```

`sanitizeVariant` 开头加：

```js
  if (platformId === 'youtube') {
    const tags = []
    for (const tag of Array.isArray(input.tags) ? input.tags : []) {
      const text = String(tag ?? '').replace(/^#+/, '').trim().slice(0, 30)
      if (text && !tags.includes(text)) tags.push(text)
    }
    return {
      title: textOf(input.title, 300),
      description: textOf(input.description, 20000),
      tags: tags.slice(0, 20),
      alteredContent: input.alteredContent !== false,
    }
  }
```

`composeCopy` 加：

```js
  if (platformId === 'youtube') return youtubeDescription(variant, options)
```
- `composeCopy` 签名改为 `(platformId, variant = {}, options = {})`。

3i. `emptyPublish` / `normalizePublish`：

```js
  return {
    ...
    cover: null,
    coverYoutube: null,
    ...
  }
```
- `targets: [...DEFAULT_TARGETS]`。
- `normalizePublish` 的 targets：
```js
  const list = Array.isArray(src.targets) ? src.targets.map(String) : []
  const hit = PLATFORM_ORDER.filter(id => list.includes(id))
  next.targets = hit.includes('youtube') ? ['youtube'] : [...DEFAULT_TARGETS]
```
- `coverYoutube` 归一化与 `cover` 相同（宽高默认 `PLATFORMS.youtube.cover`）。
- `exports` 的 targets：`normalizeTargets(item.targets, PLATFORM_ORDER)`。

- [ ] **Step 4: `src/publish/copy.js`**

- `SYSTEM` 改成按项目语言写；`userPrompt` 加 youtube 说明与 `项目语言` 行。
- `shape.youtube = { title: '', description: '', tags: [''] }`。
- `const list = normalizeTargets(targets, PLATFORM_ORDER)`。
- 测试补：`generateCopyVariants` 的 prompt 包含 YouTube 限制；`composeCopy('youtube', ...)` 带章节。

- [ ] **Step 5: 跑规则/时间轴/文案测试**

Run: `node --test test/youtube-timeline.test.js test/publish.test.js test/copy.test.js`
Expected: PASS。若有旧断言被新增 youtube variants 影响，按「短视频仍只出 XHS/X」修正断言。

---

### Task 2: Host 发布路由 + 导出

**Files:**
- Modify: `src/host.js`
- Modify: `src/publish/export.js`
- Modify tests: `test/publish-checks.test.js` / `test/publish-export.test.js` / `test/host-http.test.js`

**Interfaces:**
- `platformsFor(item)`、`makeYouTubeCover`
- `publishView` 增加 `youtubeChapters` / `coverYoutube`
- `publishChecks` 增加 youtube 缩略图检查
- `publish/generate`、`publish/save`、`publish/export` 按 allowed 平台跑
- `buildExport({ ..., chapters, language })` 写 `youtube/` 子目录

- [ ] **Step 1: host 平台分流**

```js
import { DEFAULT_TARGETS, PLATFORMS, PLATFORM_ORDER, RULE_VERSION, platformsForFormat, ... } from './publish/rules.js'
import { chapterTimeline } from './timing.js'

function platformsFor(item) {
  return platformsForFormat(item.format === 'long' || item.settings?.format === 'long' ? 'long' : 'short')
}
```

- `publishView`：
  - `const allowed = platformsFor(item)`
  - `const targets = normalizeTargets(publish.targets, allowed)`
  - `settings`、`overlap`、`offset`、`youtubeChapters`
  - `platforms: allowed.map(...)`
  - `counts`/`copyTexts` 按 allowed 生成，youtube 带 `{ chapters, language }`
  - `coverYoutube`、`youtubeChapters`
- `publishChecks` 增加 `youtubeCoverExists` 与 `chapters`，youtube 缩略图检查 warn。
- `publish/generate`：
  - `allowed`、`targets = normalizeTargets(..., allowed)`
  - `needCover`/`needYoutubeCover`
  - `draft.targets = allowed`
  - 生成后补 YouTube 缩略图。
- `publish/save`：`allowed`、`draft.targets = allowed`、只写 allowed 的 variants。
- `publish/cover`：`body.platform === 'youtube'` 走 `makeYouTubeCover`。
- `publish/export`：
  - `targets = allowed`
  - 补 XHS 封面 / YouTube 缩略图
  - `chapters = targets.includes('youtube') ? chapterTimeline(...) : []`
  - `publishChecks(..., { youtubeCoverExists, chapters, videoSecs })`
  - `buildExport({ ..., chapters, language })`

- [ ] **Step 2: `makeYouTubeCover`**

```js
async function makeYouTubeCover(store, itemId, { title, ref, layout, fontScale, textSource } = {}) {
  const state = await store.read()
  const item = findItem(state, itemId)
  const publish = await store.readPublish(itemId)
  const existing = publish.coverYoutube ?? null
  const fallbackTitle = String(publish.variants?.youtube?.title ?? item.title ?? '').trim()
  const typedTitle = typeof title === 'string' ? title.trim() : ''
  const useTitle = typedTitle || String(existing?.title ?? '').trim() || fallbackTitle || item.title
  let sourceRef = typeof ref === 'string' && ref.trim() ? ref.trim() : String(existing?.sourceRef ?? '').trim()
  if (sourceRef && !(await coverRefUsable(store, item, sourceRef))) sourceRef = ''
  if (!sourceRef) sourceRef = defaultPublishCoverRef(item)
  const cover = await renderCoverImage(store, itemId, {
    ref: sourceRef,
    title: useTitle,
    width: PLATFORMS.youtube.cover.width,
    height: PLATFORMS.youtube.cover.height,
    maxText: 24,
    layout: layout || existing?.layout || 'bottom',
    fontScale: fontScale || existing?.fontScale || 1,
  })
  const source = textSource || (typedTitle ? 'manual' : (existing?.textSource || 'auto'))
  await store.mutatePublish(itemId, draft => {
    draft.coverYoutube = { path: cover.path, title: cover.title, width: cover.width, height: cover.height, at: new Date().toISOString(), sourceRef: cover.sourceRef, layout: cover.layout, fontScale: cover.fontScale, textSource: source }
    return null
  })
  return cover
}
```

- [ ] **Step 3: `src/publish/export.js`**

- 签名加 `chapters = [], language = 'zh'`。
- youtube 分支：
  - 复制 `publish.coverYoutube` 为 `thumbnail-1280x720.png`。
  - 复制 `item.render.srtPath` 为 `subtitles.srt`（有则带）。
  - 写 `chapters.txt`（`formatTimestamp(start) title`）。
  - `copy.md` 写标题、完整描述（含章节/AI 披露）、标签。
- `readmeMarkdown`/`checklistMarkdown` 加 youtube 步骤：上传视频/缩略图、粘贴标题描述标签、勾选 altered content、分类。

- [ ] **Step 4: 测试与回归**

Run: `node --test test/publish-checks.test.js test/publish-export.test.js test/host-http.test.js`
Expected: PASS；补 youtube 的检查/导出断言。

---

### Task 3: 客户端 YouTube 发布页

**Files:**
- Modify: `client.js`
- Modify `test/click-smoke.test.js`

**Interfaces:**
- `activePlatform` 默认取 `view.platforms[0].id`
- 平台 tab 迭代 `view.platforms`
- `youtubeCard`：标题/描述/标签/AI 披露/章节预览
- `youtubeCoverCard`：1280×720 缩略图生成与下载
- `countsOf('youtube')`、`composeVariantText('youtube', ...)`

- [ ] **Step 1: 平台切换**

- `const [activePlatform, setActivePlatform] = useState('')`
- `useEffect`：view 加载后若 `activePlatform` 不在 `view.platforms`，设为第一个。
- `platformTabs` 迭代 `view.platforms`；youtube 的 icon `'YT'`、meta `'标题 · 描述 · 章节 · 缩略图'`。
- `save` payload targets 改为 `view?.targets ?? []`。
- `countsOf` 加 youtube。
- `composeVariantText` 加 youtube（带 `extra.chapters/language`）。
- 最终网格：`activePlatform === 'xiaohongshu' ? xhsCard : activePlatform === 'x' ? xCard : youtubeCard`；`youtubeCoverCard` 替代 XHS 封面/图文卡。

- [ ] **Step 2: YouTube 文案卡**

- 标题 input（maxLength 100）。
- 描述 textarea（rows 10）。
- 标签 input（逗号分隔，存数组）。
- AI 披露 checkbox（默认勾选）。
- 章节只读列表：`view.youtubeChapters.map(c => formatTimestamp(c.start) + ' ' + c.title)`。
- 底部：一键生成 / 保存 / 复制文案。
- `copy` 用 `composeVariantText('youtube', yt, { chapters: view.youtubeChapters, language: item.language })`。

- [ ] **Step 3: 缩略图卡**

- 显示 `view.coverYoutube` 预览/尺寸 1280×720。
- 大字输入 + 「生成缩略图」按钮 → `post('publish/cover', { id, platform:'youtube', title })`。
- 下载链接。

- [ ] **Step 4: 冒烟**

- `click-smoke` 的长解说/派生项目用 `data` 增加 `youtube` 平台与 `youtubeChapters`；渲染 PublishPage 不抛错。

---

### Task 4: 英文声线 + 自定义 voice id

**Files:**
- Modify: `src/tts.js`
- Modify: `src/host.js`（state voices、voice-sample-one、startVoiceSamples、startDerive 默认声线）
- Modify `client.js`（VoicePage）
- Modify `test/tts.test.js`

**Interfaces:**
- `MINIMAX_VOICES_EN`（官方确认的 6 个 ID）
- `voicesFor(provider, language = 'zh')`
- `synthesize({ ..., language })` 支持未知 voice id（自定义）并给 MiniMax 加 `language_boost`
- state 增加 `minimaxVoicesEn` / `mimoVoicesEn`

- [ ] **Step 1: 声线表**

```js
export const MINIMAX_VOICES_EN = [
  { id: 'English_expressive_narrator', label: '英文叙述者', note: '叙述感强，长解说首选', language: 'en' },
  { id: 'English_Trustworth_Man', label: '英文可信男声', note: '沉稳，适合历史', language: 'en' },
  { id: 'English_WiseScholar', label: '英文学者', note: '讲解感，适合知识长片', language: 'en' },
  { id: 'English_ManWithDeepVoice', label: '英文低沉男声', note: '低音足，压得住正剧', language: 'en' },
  { id: 'English_CalmWoman', label: '英文沉静女声', note: '克制、不甜', language: 'en' },
  { id: 'English_CaptivatingStoryteller', label: '英文故事讲述者', note: '故事腔，适合 POV', language: 'en' },
]
```

- `voicesFor(provider, language = 'zh')`：minimax 按语言返回 zh/en；mimo 返回 `VOICES`。
- `synthesizeMinimax` 接受 `language`，`voiceId` 允许未知 ID，body 加 `language_boost`。
- `synthesize` MiMo 允许未知 voice id（自定义）。

- [ ] **Step 2: state / 试听**

- `GET state` 加 `minimaxVoicesEn: voicesFor('minimax','en')`、`mimoVoicesEn: voicesFor('mimo','en')`。
- `voice-sample-one` 允许未知 voice id；按 `item.language` 传 language 和英文 fallback 文本。
- `startVoiceSamples` 用 `voicesFor(settings.ttsProvider, item.language)` 和 language。
- `startDerive`：目标 en + provider minimax → 默认 `English_expressive_narrator`；目标 zh + minimax → `presenter_male`；mimo 中文 → `白桦`。

- [ ] **Step 3: VoicePage**

- `voiceList` 按 `settings.ttsProvider` 和 `item.language` 选择。
- 加「自定义 voice id」输入；非空时 `patch({ voice: value })`。
- 英文项目提示：MiMo 未预置英文声线时建议换 MiniMax 或填自定义。

- [ ] **Step 4: 测试**

Run: `node --test test/tts.test.js test/click-smoke.test.js`
Expected: PASS；补英文声线列表/未知 id 的断言。

---

### Task 5: 文档与全量回归

- README 发布段加 YouTube；DETAIL 加 YouTube 发布包与英文声线。
- `npm test` 全绿。
- 手工验收：长解说项目发布页只有 YouTube；标题/描述/标签/章节/缩略图/AI 披露齐全；导出 `youtube/` 带 video/thumbnail/chapters.txt/subtitles.srt/copy.md；英文项目声线列表出现英文 MiniMax 声线。
