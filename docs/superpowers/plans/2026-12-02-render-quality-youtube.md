# 渲染质量补齐 + 横屏 YouTube 发布 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让成片默认达到 YouTube 可发布的响度与字幕可读性，并让横屏项目无论长短都能出 YouTube 发布包。

**Architecture:** 响度归一作为合成流水线最后一道（BGM 之后）只重编码音频；字幕行宽由画幅决定，长句在标点处拆成多条 cue；长解说新项目默认跳过独立标题卡；平台选择从“体裁”改为“画幅优先”。不改稿子、图片和现有短竖屏的数据结构。

**Tech Stack:** Node >=20 ESM、Node test runner、ffmpeg/ffprobe、手写 `client.js`。

**Spec:** `docs/superpowers/specs/2026-12-02-render-quality-youtube-design.md`

## Global Constraints

- Node >=20，ESM；不引入新依赖。
- 单文件测试：`node --test test/<file>.test.js`；全量：`npm test`。
- 不提交 git，除非用户明确要求。
- 响度目标固定 `-14 LUFS`、真峰值 `-1 dBTP`；单遍 `loudnorm`，视频流 copy。
- 横屏判定固定为 `width > height`。
- 短竖屏（小红书/X）的平台分流和数据结构不变；响度归一与字幕描边是全局改进，横屏行宽只影响横屏。
- 长解说的章节时间戳沿用 `chapterTimeline`，本计划不改章节算法。
- 不做地图、屏幕内章节卡、稿件重写。

---

## 文件结构

- Modify `src/render.js` — 新增 `normalizeLoudness`、`cueMaxChars`、`splitDisplayChunks`；改 `layoutCues` / `wrapCue` / `buildSrt` / `buildAss`。
- Modify `src/host.js` — 导入并调用 `normalizeLoudness`；字幕传画幅；长解说默认 `intro: 'none'`；横屏平台选择。
- Modify `src/store.js` — 默认 `normalizeAudio: true`。
- Modify `src/publish/rules.js` — 新增 `platformsForItem`。
- Modify `src/shots.js` — 横屏分镜提示词清洗。
- Modify `client.js` — 「成片」页加响度归一开关；BGM 区块补长解说/横屏提示。
- Create `test/loudness.test.js` — 响度归一集成测试。
- Modify `test/render.test.js` / `test/subtitles-language.test.js` — 字幕行宽、行数、描边测试。
- Modify `test/host-routes.test.js` — 长/短项目默认片头测试。
- Modify `test/publish.test.js` — 横屏平台选择测试。
- Modify `test/shots.test.js` — 横屏提示词清洗测试。
- Modify `README.md` / `docs/DETAIL.md` — 响度、字幕、横屏 YouTube 说明。

---

### Task 1: 响度归一

**Files:**
- Modify: `src/render.js:780-841`（`mixBackgroundMusic` 之后）
- Modify: `src/host.js:22`（import）、`src/host.js:2463-2515`（合成收尾）、`src/host.js:319`（`RENDER_SETTING_KEYS`）、`src/host.js:3344`（设置白名单）
- Modify: `src/store.js:29-68`（`DEFAULT_SETTINGS`）
- Modify: `client.js:3615-3622`（字幕开关附近）
- Create: `test/loudness.test.js`

**Interfaces:**
- Produces: `normalizeLoudness(input, output, { target = -14, truePeak = -1, lra = 11, duration, signal } = {}) => Promise<string>`
- Consumes: `probeDuration`（同文件已导出）、`run`（同文件私有）

- [ ] **Step 1: 写失败的集成测试**

新建 `test/loudness.test.js`：

```js
// 响度归一：手机外放和 YouTube 都按 -14 LUFS 播放，源片 -23 LUFS 会被拉响。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { normalizeLoudness, probeDuration } from '../src/render.js'

const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'

function run(bin, args) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { maxBuffer: 32 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(String(stderr || err.message).slice(-400)))
      else resolve({ stdout, stderr })
    })
  })
}

test('normalizeLoudness 把 -20 dB 测试音拉到 -14 LUFS 附近', { timeout: 120_000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-loudness-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const input = join(dir, 'in.mp4')
  const output = join(dir, 'out.mp4')
  await run(FFMPEG, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'color=c=black:s=320x180:d=5',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=5',
    '-af', 'volume=-20dB',
    '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', input,
  ])
  await normalizeLoudness(input, output, {})
  const before = await probeDuration(input)
  const after = await probeDuration(output)
  assert.ok(Math.abs(after - before) < 0.2, `时长被改变：${before} → ${after}`)

  const { stderr } = await run(FFMPEG, [
    '-hide_banner', '-nostats', '-i', output,
    '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-',
  ])
  const integrated = /I:\s*(-?[\d.]+)\s*LUFS/.exec(stderr)
  const peak = /Peak:\s*(-?[\d.]+)\s*dBFS/.exec(stderr)
  assert.ok(integrated, '读不出积分响度')
  assert.ok(Math.abs(Number(integrated[1]) + 14) <= 3, `积分响度 ${integrated[1]} LUFS，目标 -14`)
  assert.ok(peak && Number(peak[1]) <= -0.5, `真峰值 ${peak?.[1]} dBFS，目标 ≤ -0.5`)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/loudness.test.js`
Expected: FAIL，报 `normalizeLoudness is not a function`。

- [ ] **Step 3: 在 `src/render.js` 实现归一**

在 `mixBackgroundMusic` 之后、`escapeFilterPath` 之前加入：

```js
/**
 * 响度归一：平台按约 -14 LUFS 播放，源片偏小会被整体拉响，动态和手机外放都吃亏。
 * 只重编码音频，视频流直接 copy；单遍 loudnorm 对旁白足够，不额外跑测量遍。
 */
export async function normalizeLoudness(input, output, {
  target = -14, truePeak = -1, lra = 11, duration, signal,
} = {}) {
  const secs = Number(duration) > 0 ? Number(duration) : await probeDuration(input)
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-i', input,
    '-map', '0:v:0', '-map', '0:a:0',
    '-af', `loudnorm=I=${target}:TP=${truePeak}:LRA=${lra}`,
    '-c:v', 'copy',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-ac', '2',
  ]
  // 音频滤镜可能吐出零点几秒的尾巴；用原时长裁掉，音画才不会越到后面越差
  if (secs > 0) args.push('-t', secs.toFixed(3))
  args.push('-movflags', '+faststart', output)
  await run(FFMPEG, args, { signal })
  return output
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test test/loudness.test.js`
Expected: PASS。

- [ ] **Step 5: 接进合成收尾**

`src/host.js:22` 的 import 加 `normalizeLoudness`：

```js
import { buildAss, buildSrt, burnSubtitles, concatShots, concatWithFade, mixBackgroundMusic, muxSegmentAudio, normalizeLoudness, probeDuration, probePauses, renderIntroCard, renderShot, renderShotClip, segmentSpan } from './render.js'
```

在 BGM 混音块之后、`const secs = await probeDuration(finalPath)` 之前插入：

```js
  // 响度归一放在 BGM 之后：旁白和音乐的相对电平已经定好，只把整片抬到平台目标
  if (settings.normalizeAudio !== false) {
    report(offset + done, '正在归一响度…')
    const normalized = join(dirs.renders, 'video-normalized.mp4')
    const tmpNormalized = `${normalized}.tmp.mp4`
    try {
      const preNormalizeSecs = await probeDuration(finalPath)
      await normalizeLoudness(finalPath, tmpNormalized, {
        duration: preNormalizeSecs,
        signal,
      })
      await rename(tmpNormalized, normalized)
      finalPath = normalized
      done += 1
    } catch (err) {
      await rm(tmpNormalized, { force: true }).catch(() => {})
      if (signal.aborted) throw err
      // 归一失败不阻断成片：保留上一版，并在项目日志里说清楚
      await store.mutate(draft => {
        const target = findItem(draft, itemId)
        target.log.push({ at: new Date().toISOString(), text: `响度归一跳过：${String(err.message ?? err).slice(0, 80)}` })
        return null
      })
    }
  }
```

- [ ] **Step 6: 加设置项**

`src/store.js` 的 `DEFAULT_SETTINGS` 在 `burnSubtitles` 附近加：

```js
  // 响度归一：成片默认抬到 -14 LUFS，短视频和长解说都更接近平台播放电平
  normalizeAudio: true,
```

`src/host.js:319` 的 `RENDER_SETTING_KEYS` 加 `'normalizeAudio'`：

```js
const RENDER_SETTING_KEYS = new Set(['width', 'height', 'kenBurns', 'motion', 'grade', 'transition', 'intro', 'coverInVideo', 'burnSubtitles', 'shotMode', 'imageWidth', 'imageHeight', 'bgm', 'bgmVolume', 'bgmDuck', 'normalizeAudio'])
```

`src/host.js:3344` 的 allowed 数组同样加 `'normalizeAudio'`。

- [ ] **Step 7: 界面开关**

`client.js:3615-3622` 的字幕开关之后加：

```jsx
h('label', { className: 'sd-hint', style: { display: 'flex', gap: 6, alignItems: 'center', cursor: 'pointer', marginTop: 10 } },
  h('input', {
    type: 'checkbox',
    checked: settings.normalizeAudio !== false,
    onChange: event => patch({ normalizeAudio: event.target.checked }),
  }),
  '响度归一到 -14 LUFS')),
```

并把 `client.js:3613-3614` 的 BGM 帮助文案改成：

```jsx
`BGM 从 ${data.bgmDir || 'assets/bgm'} 读取（mp3 / m4a / wav / ogg / flac）。长解说和横屏建议加一条；混音在字幕压制之后，响度归一在混音之后。`
```

- [ ] **Step 8: 跑相关测试**

Run: `node --test test/loudness.test.js test/bgm-mix.test.js test/render.test.js`
Expected: 全部 PASS。

---

### Task 2: 字幕后排（横屏行宽 + 最多两行 + 描边）

**Files:**
- Modify: `src/render.js:581-767`（`CUE_MAX_CHARS` / `layoutCues` / `buildSrt` / `wrapCue` / `buildAss`）
- Modify: `src/host.js:2445-2452`（`timelineOpts`）
- Modify: `test/render.test.js` / `test/subtitles-language.test.js`

**Interfaces:**
- Produces: `cueMaxChars(width, height, language) => number`
- Produces: `splitDisplayChunks(text, maxChars, maxLines = 2) => string[]`
- Produces: `wrapCue(text, maxChars, language) => string`（从私有改为导出，供测试）
- Consumes: `CUE_MAX_CHARS`

- [ ] **Step 1: 写失败测试**

在 `test/render.test.js` 末尾加：

```js
test('横屏中文 24 字一行，长句拆成多条且每条最多两行', () => {
  const text = '洛阳城里，一个抄书的年轻人把笔一扔，说大丈夫该去边塞立功，抄这玩意儿干什么。他叫班超。那是东汉明帝年间，北匈奴还卡着西域的商道。'
  assert.equal(cueMaxChars(1920, 1080, 'zh'), 24)
  assert.equal(cueMaxChars(1080, 1920, 'zh'), 17)

  const cues = layoutCues([{ text, audioSecs: 12, shots: [{ text, start: 0, end: 12 }] }], 24)
  assert.ok(cues.length >= 2, '超过两行容量的句子应该拆成多条')
  assert.equal(cues.map(cue => cue.text).join(''), text)
  for (const cue of cues) {
    const lines = wrapCue(cue.text, 24, 'zh').split('\n')
    assert.ok(lines.length <= 2, `单条字幕超过 2 行：${lines.join(' / ')}`)
    for (const line of lines) assert.ok([...line].length <= 24, `行超过 24 字：${line}`)
  }
})

test('横屏 ASS 描边至少 4px、阴影至少 1px', () => {
  const ass = buildAss([{ text: '测试字幕。', audioSecs: 2 }], { width: 1920, height: 1080 })
  const style = ass.split('\n').find(line => line.startsWith('Style: Default'))
  assert.ok(style, '没有 Style 行')
  const fields = style.split(',')
  assert.ok(Number(fields[16]) >= 4, `Outline=${fields[16]}`)
  assert.ok(Number(fields[17]) >= 1, `Shadow=${fields[17]}`)
})
```

并修改 `test/render.test.js` 顶部 import：

```js
import {
  SEGMENT_TAIL, XFADE_PRESETS, buildAss, buildConcatArgs, buildSrt, cueMaxChars, layoutCues, segmentSpan, shotConcatArgs, wrapCue,
} from '../src/render.js'
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/render.test.js`
Expected: FAIL，`cueMaxChars is not defined`。

- [ ] **Step 3: 实现行宽与拆条**

在 `src/render.js` 的 `CUE_MAX_CHARS` 之后加：

```js
/** 一条字幕最多几行、每行几个字；横屏中文字可以放宽，竖屏仍按 17 字。 */
export function cueMaxChars(width = 1080, height = 1920, language = 'zh') {
  const wide = Number(width) > Number(height)
  if (language === 'en') return wide ? CUE_MAX_CHARS.en : 30
  return wide ? 24 : CUE_MAX_CHARS.zh
}

/**
 * 长句按标点拆成多条 cue 的内容，每块最多 maxChars*maxLines 字。
 * 标点跟着前一块走；单个超长 token 再按上限硬切。
 */
export function splitDisplayChunks(text, maxChars, maxLines = 2) {
  const source = String(text ?? '').trim()
  const limit = Math.max(1, maxChars * maxLines)
  if ([...source].length <= limit) return source ? [source] : []
  const tokens = source.match(/[^，、；：。！？…]+[，、；：。！？…]*/g) ?? [source]
  const chunks = []
  let current = ''
  for (const token of tokens) {
    if (current && [...current].length + [...token].length > limit) {
      chunks.push(current)
      current = token
    } else {
      current += token
    }
    while ([...current].length > limit) {
      const chars = [...current]
      chunks.push(chars.slice(0, limit).join(''))
      current = chars.slice(limit).join('')
    }
  }
  if (current) chunks.push(current)
  return chunks
}
```

把 `layoutCues` 的一句一镜分支改成按块分配时长：

```js
    if (shots.length) {
      // 一句一镜：直接用合成时算出的句界；超过两行的句子拆成多条，时长按字数分
      for (const shot of shots) {
        const cueText = String(shot.text ?? '').trim()
        if (!cueText) continue
        const start = Math.max(0, Number(shot.start) || 0)
        const end = Math.min(span, Math.max(start + 0.2, Number(shot.end) || 0))
        const chunks = splitDisplayChunks(cueText, maxChars, 2)
        const total = chunks.reduce((sum, chunk) => sum + [...chunk].length, 0) || 1
        let at = start
        for (const chunk of chunks) {
          const slice = ((end - start) * [...chunk].length) / total
          cues.push({ start: cursor + at, end: cursor + Math.min(end, at + Math.max(0.2, slice)), text: chunk })
          at += slice
        }
      }
    }
```

- [ ] **Step 4: 改折行与样式**

把 `buildSrt` 的行宽改为按画幅：

```js
export function buildSrt(segments, options = {}) {
  const language = options.language === 'en' ? 'en' : 'zh'
  const maxChars = cueMaxChars(options.width, options.height, language)
  return layoutCues(segments, maxChars, { ...options, language })
    .map((cue, index) => [
      String(index + 1),
      `${srtTime(cue.start)} --> ${srtTime(cue.end)}`,
      wrapCue(cue.text, maxChars, language),
      '',
    ].join('\n'))
    .join('\n')
}
```

把 `wrapCue` 改成导出，并把中文折行从“一个分句一行”改为“尽量装满一行”：

```js
export function wrapCue(text, maxChars = CUE_MAX_CHARS.zh, language = 'zh') {
  const source = String(text)
  if (language === 'en') return wrapEnglishWords(source, maxChars).join('\n')
  const lines = []
  let current = ''
  const tokens = source.match(/[^，、；：。！？…]+[，、；：。！？…]*/g) ?? [source]
  for (const token of tokens) {
    if (current && [...current].length + [...token].length > maxChars) {
      lines.push(current)
      current = token
    } else {
      current += token
    }
    while ([...current].length > maxChars) {
      const chars = [...current]
      lines.push(chars.slice(0, maxChars).join(''))
      current = chars.slice(maxChars).join('')
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : [source.trim()]
}
```

`buildAss` 里改行宽和样式：

```js
  const maxChars = cueMaxChars(width, height, lang)
```

```js
    `Style: Default,${font},${fontSize},&H00FFFFFF,&H00FFFFFF,&H99101010,&H00000000,0,0,0,0,100,100,0,0,1,${Math.max(4, Math.round(fontSize * 0.09))},${Math.max(1, Math.round(fontSize * 0.02))},2,${marginH},${marginH},${marginV},1`,
```

- [ ] **Step 5: 给 SRT 传画幅**

`src/host.js` 的 `timelineOpts` 加两个字段：

```js
  const timelineOpts = {
    overlap: hasFade ? 0.4 : 0,
    offset: (introApplied ? INTRO_SECONDS : 0) + (coverApplied ? COVER_SECONDS : 0),
    width: settings.width,
    height: settings.height,
    language: item.language === 'en' ? 'en' : 'zh',
  }
```

- [ ] **Step 6: 跑字幕测试**

Run: `node --test test/render.test.js test/subtitles-language.test.js`
Expected: 全部 PASS。

---

### Task 3: 长解说默认不加独立标题卡

**Files:**
- Modify: `src/host.js:760-775`（`createItem` settings）
- Modify: `src/host.js:1049-1050`（派生项目 settings）
- Modify: `test/host-routes.test.js`

**Interfaces:**
- Consumes: `format` 已经决定 `'short' | 'long'`
- Produces: 新项目 `settings.intro` 按体裁写入

- [ ] **Step 1: 写失败测试**

在 `test/host-routes.test.js` 的 `POST create` 测试后加：

```js
test('POST create：长解说默认不加独立片头，短视频默认加', async () => {
  const long = await postJson('/create', { topic: '长解说片头默认 ' + Date.now(), format: 'long', targetMinutes: 12 })
  assert.equal(long.status, 200)
  const longData = await long.json()
  assert.equal(longData.items[0].settings.intro, 'none')

  const short = await postJson('/create', { topic: '短视频片头默认 ' + Date.now(), format: 'short', targetMinutes: 6 })
  assert.equal(short.status, 200)
  const shortData = await short.json()
  assert.equal(shortData.items[0].settings.intro, 'title')
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/host-routes.test.js`
Expected: FAIL，长解说 `intro` 不是 `'none'`。

- [ ] **Step 3: 按体裁写默认值**

`src/host.js` 的 `createItem` 返回的 settings 里，在 `character` 之后加：

```js
        // 长解说的第一帧留给冷开场；短视频仍用标题卡开场
        intro: format === 'long' ? 'none' : 'title',
```

派生项目的 settings（`const derivedSettings = ...`）加：

```js
  derivedSettings.intro = 'none'
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test test/host-routes.test.js`
Expected: PASS。

---

### Task 4: 横屏项目开放 YouTube 发布包

**Files:**
- Modify: `src/publish/rules.js:1-13`（新增 `platformsForItem`）
- Modify: `src/host.js:30`（import）、`src/host.js:339-341`（`platformsFor`）
- Modify: `test/publish.test.js`

**Interfaces:**
- Produces: `platformsForItem(item) => string[]`
- Consumes: `platformsForFormat(format)`

- [ ] **Step 1: 写失败测试**

在 `test/publish.test.js` 加：

```js
test('横屏项目选 YouTube，竖屏短项目仍走小红书/X', () => {
  assert.deepEqual(platformsForItem({ format: 'short', settings: { width: 1920, height: 1080 } }), ['youtube'])
  assert.deepEqual(platformsForItem({ format: 'short', settings: { width: 1080, height: 1920 } }), ['xiaohongshu', 'x'])
  assert.deepEqual(platformsForItem({ format: 'long', settings: { width: 1080, height: 1920 } }), ['youtube'])
})
```

并在顶部 import 加 `platformsForItem`。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/publish.test.js`
Expected: FAIL，`platformsForItem is not a function`。

- [ ] **Step 3: 实现平台选择**

`src/publish/rules.js` 的 `platformsForFormat` 之后加：

```js
/** 平台按画幅优先：横屏就是 YouTube，竖屏才回到体裁分流。 */
export function platformsForItem(item = {}) {
  const settings = item.settings ?? {}
  if (Number(settings.width) > Number(settings.height)) return ['youtube']
  return platformsForFormat(item.format === 'long' || settings.format === 'long' ? 'long' : 'short')
}
```

`src/host.js` 的 import 把 `platformsForFormat` 换成 `platformsForItem`（如果别处没再用）：

```js
import { PLATFORMS, PLATFORM_ORDER, RULE_VERSION, clipWindow, composeCopy, countVariant, formatDuration, normalizeTargets, platformsForItem, sanitizeVariant, validateCopy, validateVideo, variantIsEmpty } from './publish/rules.js'
```

```js
function platformsFor(item) {
  return platformsForItem(item)
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test test/publish.test.js test/youtube-publish-view.test.js test/publish-checks.test.js`
Expected: 全部 PASS。

---

### Task 5: 横屏分镜提示词清洗

**Files:**
- Modify: `src/shots.js:173-190`（`normalizeSentencePrompts`）
- Modify: `src/host.js:1487`（调用处）
- Modify: `test/shots.test.js`

**Interfaces:**
- Produces: `normalizeFraming(prompt, horizontal = false) => string`
- 改 `normalizeSentencePrompts(parsed, requested, { horizontal = false } = {})`

- [ ] **Step 1: 写失败测试**

在 `test/shots.test.js` 加：

```js
test('横屏清洗：去掉竖屏构图和下方留白，换成横屏构图', async () => {
  const { normalizeFraming, normalizeSentencePrompts } = await import('../src/shots.js')
  assert.equal(
    normalizeFraming('帐中近景，一人立起。竖屏构图，人物偏中上，下方留白。', true),
    '帐中近景，一人立起。横屏 16:9 构图，主体居中，四周留出空间。',
  )
  assert.equal(
    normalizeFraming('帐中近景。竖屏构图，下方留白。', false),
    '帐中近景。竖屏构图，下方留白。',
  )
  const got = normalizeSentencePrompts(
    { segments: [{ idx: 0, prompts: ['一人立起。竖屏构图，下方留白。'] }] },
    [{ sentences: ['一人立起。'] }],
    { horizontal: true },
  )
  assert.equal(got.get(0)[0], '一人立起。横屏 16:9 构图，主体居中，四周留出空间。')
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test test/shots.test.js`
Expected: FAIL，`normalizeFraming is not a function`。

- [ ] **Step 3: 实现清洗**

在 `src/shots.js` 的 `normalizeSentencePrompts` 之前加：

```js
/**
 * 横屏项目里模型仍可能抄竖屏规则，输出「竖屏构图 / 下方留白」。
 * 出图前统一改写成横屏构图，避免主体顶到上半屏、下半屏空。
 */
export function normalizeFraming(prompt, horizontal = false) {
  let text = String(prompt ?? '').trim().replace(/\s+/g, ' ')
  if (!horizontal) return text
  text = text.replace(/竖屏构图[^。；;]*[。；;]?/g, '横屏 16:9 构图，主体居中，四周留出空间。')
  text = text
    .replace(/[，,]?\s*(画面)?下部(留白|留给字幕)/g, '')
    .replace(/[，,]?\s*下方留白/g, '')
  return text.replace(/\s+/g, ' ').trim()
}
```

把 `normalizeSentencePrompts` 改成：

```js
export function normalizeSentencePrompts(parsed, requested, { horizontal = false } = {}) {
  const rows = Array.isArray(parsed?.segments) ? parsed.segments : []
  const out = new Map()
  for (const row of rows) {
    const idx = Number(row?.idx)
    if (!Number.isInteger(idx) || idx < 0 || idx >= requested.length) continue
    const want = requested[idx].sentences.length
    const prompts = Array.isArray(row?.prompts) ? row.prompts : []
    const clean = []
    for (let i = 0; i < want; i += 1) {
      clean.push(normalizeFraming(String(prompts[i] ?? ''), horizontal).slice(0, 300))
    }
    if (clean.some(Boolean)) out.set(idx, clean)
  }
  return out
}
```

- [ ] **Step 4: 调用处传画幅**

`src/host.js:1487`：

```js
      const got = normalizeSentencePrompts(extractJson(text), batch.map(row => ({ sentences: row.sentences })), {
        horizontal: Number(settings.width) > Number(settings.height),
      })
```

- [ ] **Step 5: 跑测试确认通过**

Run: `node --test test/shots.test.js test/shots-plan.test.js test/shots-batch.test.js`
Expected: 全部 PASS。

---

### Task 6: 文档 + 这条片的落地清单

**Files:**
- Modify: `README.md`（合成/发布相关段落）
- Modify: `docs/DETAIL.md`（合成流水线）
- 不改代码

- [ ] **Step 1: 更新 README**

在「成片」设置说明里补三句：

```markdown
- 合成最后会做一次响度归一（-14 LUFS、-1 dBTP），只重编码音频，视频流不重新编码；可在「成片」页关掉。
- 横屏中文字幕按 24 字/行、最多 2 行排版；竖屏仍是 17 字/行。
- 横屏项目无论长短都走 YouTube 发布包；长解说新项目默认不加独立标题卡，冷开场直接起。
```

- [ ] **Step 2: 更新 DETAIL**

在合成流水线里补一行顺序：

```markdown
镜头拼接 → 片头/封面 → 字幕压制 → BGM 混音 → 响度归一（loudnorm -14 LUFS，只重编码音频）
```

- [ ] **Step 3: 这条片的落地清单（人工执行，不写代码）**

- [ ] 往 `~/.dsh/sound-picture-desk/assets/bgm/` 放一首可商用 BGM；在「成片」页选中，音量 0.16–0.18，保留 duck。
- [ ] 项目设置里确认 `normalizeAudio` 打开；标题卡可以保留（BGM 会盖住原来的静音段），也可以选「不加片头」。
- [ ] 重新合成，确认成片响度 -14 ± 2 LUFS、横屏字幕最多 2 行。
- [ ] 打开发布页，此时应出现 YouTube；生成 1280×720 缩略图，写标题/描述/标签，确认 AI 披露默认勾选。
- [ ] 可选：给 6–8 个段落下 `chapter` 字段，发布页会自动把章节时间戳拼进描述；不设也能导出，只是没有章节。

- [ ] **Step 4: 跑全量测试**

Run: `npm test`
Expected: 全部 PASS；若只有与本计划无关的既有失败，记录失败名并说明。

---

## 自检

- **Spec coverage**：响度（Task 1）、字幕（Task 2）、长解说片头（Task 3）、横屏 YouTube（Task 4）、横屏提示词（Task 5）、文档与落地（Task 6）。Spec 非目标里的地图、屏幕内章节卡、手动章节界面没有混进本计划。
- **Placeholder scan**：每个代码步骤都有具体文件、函数名和代码；没有 “TBD / 类似 Task N”。
- **Type consistency**：`normalizeLoudness`、`cueMaxChars`、`splitDisplayChunks`、`wrapCue`、`platformsForItem`、`normalizeFraming` 在每个任务里的签名一致；`settings.normalizeAudio` 在 store、host、client 三处同名。
