# YouTube 封面工坊 + 长解说快剪 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让声画工作台生成高对比、短标题的 YouTube 封面，并为长解说加入不增加生图请求的快剪节奏。

**Architecture:** 新建 `src/covers.js`，集中处理封面文案、底图选择和 ffmpeg 排版；Host 只负责项目状态与发布数据接入。长解说快剪由 `render.js` 的纯切片函数和现有 `renderShotClip` 组合完成。

**Tech Stack:** Node >=20 ESM、Node test runner、ffmpeg、手写 `client.js`

**Spec:** `docs/superpowers/specs/2026-12-06-youtube-cover-studio-design.md`

## Global Constraints

- 不引入新依赖。
- 不自动改写旧项目旁白，不重新生成图片。
- 封面固定 1280×720；三种排版为 `right`、`left`、`top`。
- 长解说快剪上限默认 4.5 秒；短视频默认关闭。
- 自动封面失败不阻断成片。
- 不提交 git，除非用户明确要求。

## Review Focus

- 标题没有冒号或年份：仍要得到可读主标题和空副标题。
- 第一张图是空房间：不能继续拿它当默认封面。
- `publish.json` 不存在：自动补封面仍要工作。
- 封面文件路径存在但文件丢失：必须重新生成。
- 老长解说没有 `shotMaxSeconds`：不能意外把短视频拆碎。

---

### Task 1: 封面文案与底图选择

**Files:**
- Create: `src/covers.js`
- Test: `test/cover-copy.test.js`

**Interfaces:**
- Produces: `deriveCoverCopy({ title, angle, language, years }) => { headline, subline, badge }`
- Produces: `pickYouTubeCoverImage(item) => string`

- [ ] **Step 1: 写失败测试**

覆盖以下断言：

```js
assert.deepEqual(deriveCoverCopy({
  title: 'Alibaba: From 1999 to 2026',
  language: 'en',
}), {
  headline: 'ALIBABA',
  subline: '1999 → 2026',
  badge: '27 YEARS',
})

assert.deepEqual(deriveCoverCopy({
  title: '阿里巴巴 1999-2026',
  language: 'zh',
}), {
  headline: '阿里巴巴',
  subline: '1999 → 2026',
  badge: '27 年',
})
```

底图测试使用第一镜空房间、第三镜马云白板近景，断言选择第三镜。

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test test/cover-copy.test.js`
Expected: FAIL，模块或导出不存在。

- [ ] **Step 3: 实现纯函数**

`deriveCoverCopy` 清理空白、提取年份范围、按中英文截短标题；`pickYouTubeCoverImage`
只扫描前 3 段，按人物/动作/近景加分、空镜头减分，无候选时回退首张图片。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test test/cover-copy.test.js`
Expected: PASS。

---

### Task 2: 三种封面排版

**Files:**
- Modify: `src/covers.js`
- Test: `test/youtube-cover-render.test.js`

**Interfaces:**
- Consumes: `deriveCoverCopy`
- Produces: `renderYouTubeCover({ source, output, workDir, copy, style = 'right', width = 1280, height = 720, signal }) => Promise<string>`

- [ ] **Step 1: 写失败的 ffmpeg 集成测试**

用 1280×720 测试底图分别渲染 `right`、`left`、`top`，断言文件存在、
ffprobe 尺寸为 1280×720，三种输出哈希不相同。

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test test/youtube-cover-render.test.js`
Expected: FAIL，`renderYouTubeCover` 不存在。

- [ ] **Step 3: 实现渲染**

用 textfile 传主标题、副标题、徽章；按排版计算信息板位置和字号；统一执行
`scale/crop`、对比饱和、vignette、drawbox、drawtext。

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test test/youtube-cover-render.test.js`
Expected: PASS。

---

### Task 3: Host 与发布页接入

**Files:**
- Modify: `src/host.js`
- Modify: `src/publish/rules.js`
- Modify: `client.js`
- Test: `test/youtube-cover-route.test.js`
- Test: `test/host-routes.test.js`

**Interfaces:**
- Consumes: `deriveCoverCopy`, `pickYouTubeCoverImage`, `renderYouTubeCover`
- Produces: `publish.coverYoutube.{headline,subline,badge,style,path,width,height}`

- [ ] **Step 1: 写失败测试**

测试：

1. `publish/cover` 接受 `headline`、`subline`、`badge`、`style`；
2. `publish.json` 缺失时仍能生成封面；
3. 路径存在但文件丢失时重新生成；
4. 非法 `style` 回落 `right`。

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test test/youtube-cover-route.test.js test/host-routes.test.js`
Expected: FAIL，新字段被丢弃或封面未生成。

- [ ] **Step 3: 接入 Host**

`makeYouTubeCover` 改用新渲染器；自动补封面用文件存在性判断；`normalizePublish`
保留新字段并清理非法值。

- [ ] **Step 4: 接入发布页**

YouTube 缩略图卡片增加主标题、副标题、徽章、排版选择；生成按钮提交这些字段。

- [ ] **Step 5: 运行相关测试**

Run: `node --test test/youtube-cover-route.test.js test/host-routes.test.js test/youtube-publish-view.test.js`
Expected: PASS。

---

### Task 4: 长解说快剪

**Files:**
- Modify: `src/render.js`
- Modify: `src/store.js`
- Modify: `src/host.js`
- Modify: `client.js`
- Test: `test/shot-slices.test.js`

**Interfaces:**
- Produces: `planShotSlices(frames, maxFrames) => number[]`
- Consumes: `settings.shotMaxSeconds`

- [ ] **Step 1: 写失败测试**

断言：

```js
assert.deepEqual(planShotSlices(240, 135), [135, 105])
assert.deepEqual(planShotSlices(120, 135), [120])
assert.deepEqual(planShotSlices(20, 0), [20])
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test test/shot-slices.test.js`
Expected: FAIL，函数不存在。

- [ ] **Step 3: 实现切片并接入渲染**

新增 `DEFAULT_SETTINGS.shotMaxSeconds = 0`；新增长解说创建时写 4.5。
一句一镜渲染时把超过上限的 frames 拆成多个 `renderShotClip`，复用同图并轮换
`auto` 运镜；成片页增加“最长单镜”选择。

- [ ] **Step 4: 运行测试**

Run: `node --test test/shot-slices.test.js test/render.test.js test/host-routes.test.js`
Expected: PASS。

---

### Task 5: 旧视频封面交付与全量验证

**Files:**
- No source changes
- Output: `$DSH_HOME/sound-picture-desk/projects/<id>/covers/*.png`

- [ ] **Step 1: 生成中文和英文封面**

用新 Host 封面函数为 `bk_de2cab223efa` 和 `bk_b335d94285f6` 各生成一张 1280×720 封面。

- [ ] **Step 2: 验证封面**

用 `ffprobe` 检查尺寸，用 `view_image` 检查主体、文字和安全区。

- [ ] **Step 3: 跑全量测试**

Run: `npm test`
Expected: 全绿。

- [ ] **Step 4: 检查工作区**

Run: `git status --short`
Expected: 只包含本次相关文件和用户已有未跟踪文档。
