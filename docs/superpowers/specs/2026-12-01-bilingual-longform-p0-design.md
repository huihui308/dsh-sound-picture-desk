# P0 设计：双语长解说产线（大纲 / 派生 / YouTube 发布）

- 日期：2026-12-01
- 状态：草案，待确认
- 范围：P0 的三条工作流 A / B / C
- 首个实施计划：只覆盖 A（可编辑大纲 + 结构模板）

## 1. 背景

用户最近点赞的 YouTube 视频集中在 AI 生成的历史长解说，可归纳为 5 种结构：通史压缩、阶梯 POV、第二人称流程、日常史/清单、论点驱动。用户要做**中英两个频道**，两个频道各自原生写稿，不逐句互译，但共享同一套分镜骨架与画面资产。

工作台 1.3.0 已有长解说的「大纲 → 逐章扩写 → 一句一镜 → 合成」，但它有两个结构性缺口：

1. 大纲和扩写是一次性任务，中间结果看不到、改不了；结构也只有「按时间/因果推进」一种。
2. 项目是单语言的；没有把一套分镜复用到另一语言的原生写稿流程。
3. 发布只支持小红书 / X；没有 YouTube 的标题/描述/章节/缩略图/AI 披露，也没有英文声线。

## 2. 目标与非目标

### 目标

- 长解说项目可以**单独生成大纲、编辑章节与 beats、再单独扩写**。
- 结构模板至少覆盖 `entireHistory`（通史压缩）和 `ordeal`（第二人称流程），注册表可继续加 `dailyLife` / `thesis` / `povLadder`。
- 一个出完图的项目可以**派生另一语言**：复制分镜与图片，目标语言按镜写原生稿（不是翻译），各自配音/渲染/发布。
- 新增 YouTube 发布包：标题、描述、标签、章节时间戳、SRT、1280×720 缩略图、AI 披露。
- 英文项目使用英文声线，中文项目使用中文声线。

### 非目标

- 不做 `locales: {en, zh}` 的完整 i18n 数据模型；P0 用「兄弟项目 + 复制分镜」。
- 不做自动上传 / OAuth；发布仍是「导出包 + 引导」。
- 不做 B 站规则（P0 先出 YouTube 中文版，B 站另开）。
- 不做 BGM / 音效 / 多轨配乐（P1）。
- 不做画面 QA、图片并发、来源账本（P2）。
- 不把单语项目的「先写稿再切镜」顺序反过来；只给派生项目加「按固定分镜写稿」。

## 3. 架构：共享层与语言层

```
大纲（章节 + beats，语言中立的事实）
        │
        ├─ 英文稿（原生）→ TTS(en) → render(en)
        │                         ↕ 共享 shotPlan（有序图片 + 章映射）
        └─ 中文稿（原生）→ TTS(zh) → render(zh)
```

- **共享层**：`outline`、`shotPlan`（有序图片 + 视觉描述 + 章索引）、`anchors`、`visualStyle`、`character`。
- **语言层**：项目的 `language`、`segments[]`（文字/音频/渲染）、`publish`。
- **源层**：`rawText`、`references`；后续 P2 加 `sources`。

### 为什么用兄弟项目，而不是 `locales` 映射

现有 `store.js`、`host.js`、`render.js`、`checks.js`、`client.js` 全部以 `item.segments[]` 为单一语言层。改成 `locales: {en, zh}` 要动读写锁、阶段判定、渲染、发布和全部界面，风险和迁移量都大。兄弟项目把「共享」限制在分镜/图片/大纲上，其余字段完全复用现有流水线，可回退、可单独删除。

## 4. 数据模型

### 4.1 项目

```js
item.language = 'zh' | 'en'          // 已有
item.format = 'short' | 'long'       // 已有
item.settings.structure = 'entireHistory' | 'ordeal' | 'dailyLife' | 'thesis' | 'povLadder'
item.outline = {
  title, angle,
  structure,                         // 生成时用的结构，之后只读
  chapters: [{ title, seconds, beats: string[] }],
  warnings: string[],                // 校验提醒，不阻断
  generatedAt
}
item.derivedFrom = null | '<source project id>'   // B
item.derivedMode = null | 'sharedShots'            // B
item.shotPlan = null | [{ idx, imagePath, desc, chapterIdx, targetSeconds }]  // B
```

- `item.outline` 已经存在（`host.js` 的 `itemView` 已返回），只是没有写入/编辑接口。
- `structure` 在**创建项目时**定；生成大纲后只读。A 不改 `item-settings` 白名单，避免「换了结构但旧大纲还在」的半新半旧状态。
- 老项目没有 `structure` → 一律按 `entireHistory` 处理，行为不变。

### 4.2 结构注册表

新增 `src/structures.js`：

```js
export const STRUCTURES = {
  entireHistory: {
    id: 'entireHistory',
    label: '通史压缩',
    note: '一条时间线讲完，开场抛反常问题',
    minChapters: 6, maxChapters: 13,
    minSeconds: 45, maxSeconds: 120,
    outlineSystem(language),          // 大纲 system prompt
    chapterSystem(language),          // 扩写 system prompt
    warnings(outline, { minutes, language })  // 返回 string[]
  },
  ordeal: { ... },
  // dailyLife / thesis / povLadder 先占位，P1 再实现
}
export function structureOf(id)      // 未知 id 落回 entireHistory
export function structureList()      // 给界面下拉
```

- P0 实现 `entireHistory` 和 `ordeal`。
- `entireHistory` 沿用现有 `buildOutlineSystem` / `buildChapterSystem` 的文本和约束，保证老测试和老项目不变。
- `ordeal` 的大纲要求：全篇第二人称「你」；章节是同一场流程/ ordeal 的阶段（被抓 → 关押 → 审讯 → 处置……），不按年代；第 1 章直接把听众丢进现场；每章 60–120 秒，6–10 章。
- 结构只影响 prompt 和校验区间；扩写产出的 `segments` 结构不变，下游不用分叉。

### 4.3 大纲 schema 与校验

- 章节：`title` 非空、8–40 字；`seconds` 夹到结构区间；`beats` 去空、最多 5 条、每条 ≤80 字。
- 致命错误（抛错）：章节数 < `minChapters`；清洗后 beats 全空。
- 提醒（写入 `warnings`，不阻断）：总时长偏离目标 ±25%；章节标题重复；`ordeal` 里出现「第 X 年」这类纯年代标题；第 1 章没有问句/反常识钩子（启发式判断，只提醒）。
- 总秒数仍按目标时长重分配（沿用现有 `normalizeOutline` 的做法），但每章夹在结构的 `minSeconds/maxSeconds`。

## 5. 工作流 A：可编辑大纲 + 结构模板

### 5.1 写稿拆两段

`src/script.js` 把 `writeLongScript` 拆成：

```js
export async function generateOutline(ctx, opts)   // 只出大纲
export async function expandOutline(ctx, outline, opts)  // 只扩写
export async function writeLongScript(ctx, opts) {  // 兼容旧调用
  const outline = opts.outline ?? await generateOutline(ctx, opts)
  return expandOutline(ctx, outline, opts)
}
```

- `generateOutline`：调模型 → `extractJson` → `normalizeStructuredOutline` → 返回 `{ outline }`；不碰 `segments`。
- `expandOutline`：按 `LONG_FORM.chaptersPerBatch` 分批扩写 → `packChapterSegments` → 返回 `{ title, angle, segments, outline }`。
- `writeLongScript` 保留，老调用方（以及「一键生成」）不改。

### 5.2 接口

全部走现有 POST switch（`host.js`）：

| path | 请求 | 行为 |
|---|---|---|
| `outline` | `{ id, regenerate?: boolean }` | 启动 `outline` 任务；生成并落盘 `item.outline`；不动 `segments`。已有大纲且 `regenerate !== true` → 409「已有大纲，确认重出」 |
| `outline/save` | `{ id, outline }` | 同步校验 + 落盘；返回 `{ item }`；任务运行中 → 409；不覆盖 `segments` |
| `expand` | `{ id, replace?: boolean }` | 启动 kind `script` 任务（复用现有进度/停止/阶段逻辑）；读 `item.outline` 扩写；替换 `segments`；成功后清 `images/`。已有 `segments` 且 `replace !== true` → 409「扩写会替换现有稿子，确认后重试」 |

- `script` 保持原行为：短视频一次写完；长解说若 `item.outline` 存在则直接扩写，否则「生成大纲 + 扩写」一次跑完（兼容老客户端）。
- `outline` 任务：`total = 1`，进度文案「正在搭大纲…」。
- `expand` 任务：kind 用 `script`，进度文案「正在扩写第 i/n 批…」，这样客户端现有的「任务完成 → 跳到稿子页」逻辑不用改。
- 落盘：
  - `outline`：`target.outline = result.outline`、`target.log.push('大纲：N 章 · 结构')`。
  - `expand`：`target.title = outline.title || target.title`、`target.angle = outline.angle`、`target.segments = result.segments`、`target.outline = outline`、`target.render = null`，清 `images/`。
- `itemView` 增加 `outline`（已有）、`derivedFrom`、`derivedMode`、`shotPlan` 摘要（B 用）。

### 5.3 界面

#### 新建对话框

- `format === 'long'` 时，在「画面节奏」下面加一行「结构」：
  - 通史压缩 / 第二人称流程（P0 两个）；默认 `entireHistory`。
  - 短视频隐藏。
- `submit` 时把 `structure` 传给 `create`。
- `createItem` 校验结构 id，未知落回 `entireHistory`。

#### 稿子页

`ScriptPage`（`client.js`）对 `format === 'long'` 改为：

```
[大纲卡]
  结构：通史压缩 · 预计 18:00 · 12 章
  [生成大纲]（无大纲时）/ [重新生成大纲]（有大纲时）
  第 1 章  [标题输入] [90 秒] [beats 多行文本] [删除]
  ...
  [+ 添加一章]
  合计 18:00 / 目标 18:00 · 提醒：……
  [保存大纲] [按大纲扩写]
[分段稿]
  ...现有 SegmentCard...
```

- **无 segments 时不要提前 `NeedPrev`**：长解说即使还没有稿子，也要显示大纲卡；短视频保持原样。
- 大纲卡用本地 state 编辑，`item.id` 变化时重置；「保存大纲」调 `outline/save`；「按大纲扩写」调 `expand`。
- 已存在 `segments` 时，点「按大纲扩写」先弹确认（复用现有确认弹层样式），提示会替换稿子、配音和图片；确认后带 `replace: true`。
- 大纲任务运行中：按钮禁用，显示进度条和「正在搭大纲…」；完成后 `useEffect` 把页面切到 `scripted`（和现在 script 完成后的行为一致）。
- 结构生成后只读显示；要换结构，走「重新生成大纲」并确认。
- 阶段提示：
  - `stageHint(item, 'scripted')`：长解说有大纲、无 segments → `大纲 N 章 · 待扩写`；有 segments → 现有 `N 段 · X 字`。
  - `defaultTab`：长解说有 `outline` 但无 segments → 落在 `scripted`，不要停在 `idea`。
- 「生成稿件」按钮：
  - 短视频：保持「生成稿件」。
  - 长解说：无大纲 → 「生成大纲」；有大纲 → 「按大纲扩写」。不再默认一键跑完，避免用户看不到中间结果。

### 5.4 老行为兼容

- 老项目 `structure` 缺失 → `entireHistory`，大纲 prompt/清洗与 1.3.0 一致。
- 老客户端调 `script` → 仍然「大纲 + 扩写」一次跑完。
- `normalizeOutline` 保留导出；内部委托 `normalizeStructuredOutline`，默认结构 `entireHistory`，现有 `script-long.test.js` 的断言不变。

## 6. 工作流 B：双语派生（后续 spec，先定架构）

### 6.1 前置条件

源项目满足：有 `outline`；所有 `segments[].shots[]` 都有 `imagePath`（即已出完图）。不满足时「派生」按钮置灰，提示先出图。

### 6.2 流程

1. `POST derive { id, language }`：
   - 新建兄弟项目：`derivedFrom = source.id`、`derivedMode = 'sharedShots'`、`language = target`、复制 `settings`（视觉风格/角色锁/画幅/`shotMode='sentence'`），不复制音频/渲染/发布。
   - 复制源项目的 `images/` 到新项目目录（复制，不做符号链接；删除任一项目互不影响）。
   - 从源项目按顺序展开 `segments[].shots[]`，生成 `item.shotPlan = [{ idx, imagePath, desc, chapterIdx, targetSeconds }]`；`targetSeconds` 先按 `chapter.seconds / 该章镜数` 算，夹在 3–8 秒。
   - 启动 kind `derive` 任务：把 `outline` 的章节名/angle/beats 翻成目标语言（只翻骨架，不翻正文），落盘到新项目的 `outline`。
2. 用户在新项目里检查/编辑翻译后的大纲（复用 A 的大纲卡）。
3. `POST derive/write { id }`：按 `shotPlan` 逐镜写目标语言旁白。
   - 输入：目标语言章节名 + beats + 该章镜头的视觉描述（源语言即可，模型能看懂）+ 每镜目标秒数 + 上一章结尾。
   - 硬约束：**每镜恰好一句**，数量与镜头数完全一致；不许合并/拆分镜头；不是翻译，按目标观众重写；事实只取自 beats。
   - 输出 `{ chapters: [{ idx, lines: [{ shotIdx, text }] }] }`；按 shotIdx 对上，缺句抛错，多余忽略。
   - 长章按 10–15 镜分批，避免单次输出过长。
   - 写完后按 4 镜一组打包成 `segments`；每个 `segment.shots[]` 复制 `shotPlan` 的 `imagePath`/`desc`/`idx`，`text` 为对应镜的句子；`chapter` 为目标语言章节名。
4. 后续配音/渲染/发布走现有流水线。

### 6.3 失败与回退

- 目标语言句子数与镜头数对不上 → 任务失败，保留已翻译的大纲和已复制的图片；重跑 `derive/write` 即可。
- 某句明显过长/过短 → 不阻断，写 `segment.error` 提醒；后续可加「按镜重写」。
- 派生时可选「重新出图」（P0 不做）：不走 `sharedShots`，按普通项目重新写稿出图。

## 7. 工作流 C：YouTube 发布 + 英文声线（后续 spec）

### 7.1 平台规则

`src/publish/rules.js` 增加 `youtube`：

- 标题 ≤100 字符；描述 ≤5000 字符；标签 3–15 个、合计 ≤500 字符。
- 视频：非阻塞提醒（≤12 小时、≤256 GB）。
- 章节：至少 3 章，第一条必须 `00:00`，每章 ≥10 秒；时间戳由成片时间轴生成，模型不编。
- 缩略图：1280×720，JPG/PNG，≤2 MB。
- AI 披露：`alteredContent` 勾选项，写进发布包 checklist 和描述模板。

### 7.2 章节时间戳

新增 `chapterTimeline(segments, outline, { overlap, offset })`，放 `src/timing.js`：

- 用 `segmentSpan(row.audioSecs)` 累加，和 `layoutCues` 同一套算法。
- 每段归到 `row.chapter`；章节第一段的起点即章节起点。
- `overlap` 用成片的转场值（0 或 0.4）；`offset` 用片头 3 秒 + 封面 0.8 秒（与 `host.js` 的 `INTRO_SECONDS` / `COVER_SECONDS` 一致）。
- 输出 `[{ title, start }]`；发布文案生成后再把时间戳拼进描述，避免模型编时间。

### 7.3 缩略图

- 复用 `renderCoverImage`（`host.js:1951`），传 `width: 1280, height: 720`，单独存到 `publish.coverYoutube` / `covers/youtube-<stamp>.png`。
- 大字默认 4–8 字；中英各出一版，共用同一底图。

### 7.4 发布包

- `PLATFORM_ORDER` 增加 `youtube`；`copy.js` 增加 `{ title, description, tags[] }` 形状。
- 导出目录：`exports/<stamp>/youtube/{video.mp4, thumbnail.jpg, copy.md, chapters.txt, subtitles.srt}`。
- 描述模板：钩子段 + 章节列表 + Sources（有则带）+ AI 披露 + 标签。
- UI：发布页新增 YouTube 页签；标题/描述/标签可编辑；章节只读预览；缩略图预览；AI 披露勾选；发布前检查复用 `validateCopy` / `validateVideo`。

### 7.5 英文声线

- `src/tts.js` 的声线表加 `language` 字段；`voicesFor(provider, language)` 按项目语言过滤。
- 英文声线优先从 MiniMax 的英文 voice_id 里选 3–5 个；同时保留一个「自定义 voice_id」输入，避免预置不全。
- 英文项目默认选一个英文男声/女声；中文项目保持现有默认。
- 英文旁白继续用 `INSTRUCTION_EN`；长解说英文稿加一条「native English, no translationese」的二次润色 prompt。

## 8. 接口与任务汇总

| 工作流 | 接口 | 任务 kind |
|---|---|---|
| A | `outline` / `outline/save` / `expand` | `outline` / `script` |
| B | `derive` / `derive/write` | `derive` / `script` |
| C | `publish/generate` 的 `targets` 加 `youtube`；`publish/export` 支持 youtube | `publish-copy` |

`state` 返回增加 `structures: structureList()`；`itemView` 增加 `derivedFrom` / `derivedMode` / `shotPlan` 摘要；`item-settings` 白名单增加 `structure`。

## 9. 测试

### A

- `test/structures.test.js`（新增）：`structureOf` 未知 id 落回 `entireHistory`；`entireHistory` / `ordeal` 的章节区间、秒数夹取、warnings。
- `test/script-long.test.js`：`generateOutline` 只出大纲、不产生 segments；`expandOutline` 用现成大纲产生 segments；`writeLongScript` 兼容旧行为；`normalizeOutline` 旧断言不变。
- `test/host-routes.test.js`：`outline` 任务落盘；`outline/save` 校验；`expand` 无 `replace` 时 409；`expand` 清图片。
- `test/click-smoke.test.js`：长解说项目渲染大纲卡，按钮可点不报错。

### B

- `derive` 创建兄弟项目、复制图片、`shotPlan` 数量正确；`derive/write` 的 normalizer 对不上号时抛错；派生项目的 `segments[].shots[].imagePath` 全部指向已复制文件。

### C

- `chapterTimeline` 与 `layoutCues` 在有无转场/片头/封面时对齐；YouTube 规则边界（标题 100、标签 500、章节 3 条且首条 00:00）；导出包文件齐全。

## 10. 验收标准

- 长解说项目能：生成大纲（独立任务）→ 编辑章节/秒数/beats → 保存 → 扩写；中间结果可见、可改。
- `entireHistory` 与 `ordeal` 生成的大纲在章节命名和推进方式上明显不同。
- 老项目、老客户端行为不变；现有测试全过。
- 派生项目与源项目共享同一组图片；目标语言稿每镜一句；配音/渲染/发布能走通。
- YouTube 发布包导出后，描述里的章节时间戳与成片一致，缩略图 1280×720，AI 披露在 checklist 里。
- 英文项目用英文声线，中文项目用中文声线。

## 11. 实施顺序

1. **A**（本 spec 对应的第一个实施计划）：结构注册表 → 写稿拆分 → 接口 → 界面 → 文档。
2. **B**：派生流程；依赖 A 的大纲卡和 `outline` 数据。
3. **C**：YouTube 发布 + 英文声线；与 A/B 相对独立，可并行。

每个工作流单独出实施计划；A 完成后先验证一个英文 18 分钟样片，再进入 B。

## 12. 风险

- **结构模板写歪**：`ordeal` 容易写成普通年代叙事。用 prompt 硬约束 + 大纲 warnings 提醒，不阻断。
- **目标语言句长失控**：派生按镜写句，句子长度决定镜头时长；加「每镜 4–6 秒、约 18–25 字 / 10–15 词」的预算和 warning。
- **共享图片不贴脸**：目标语言旁白与源语言画面可能不完全对应；派生界面在每句旁显示对应缩略图，人工可发现；后续提供「按镜重写 / 重新出图」。
- **章节时间戳漂移**：必须复用 `segmentSpan`、转场 overlap、片头/封面 offset；加 `chapterTimeline` 对齐测试。
- **YouTube API 限制**：P0 只导出包，不自动上传；不引入 OAuth。

## 13. 已决定的边界

- **英文声线不写死 voice_id**：C 实施时按服务商当时的可用列表配置 3–5 个预置，并保留「自定义 voice_id」输入；spec 不猜具体 id。
- **B 站不在 P0**：P0 的中文发布只做 YouTube 中文版；B 站规则单独开 C 的后续 spec，不混进本轮。
- **不做自动上传**：YouTube 发布仍是导出包 + 人工上传，不引入 OAuth 和账号凭据。
