# 声画工作台（dsh-sound-picture-desk）

<p align="center"><img src="assets/icon.svg" width="112" alt="声画工作台"></p>

## 它解决什么

成片的制作顺序是固定的：稿子 → 配音 → 画面 → 装配。每一步都依赖上一步的产物，手工做的时候要在多个工具之间来回搬文件。这个插件把顺序固定下来，每步的产物落在项目目录里，下一步直接读。

## 六步与发布

| 步骤 | 做什么 | 什么时候算完成 |
|---|---|---|
| 选题 | 建项目，收题材与可选原文 | 有项目 |
| 稿子 | 模型写分段旁白，每段配画面描述 | 分段 ≥ 2 |
| 参考图 | 抽人物/场景锚点，逐张确认 | 锚点全部定稿或没建过 |
| 旁白 | 逐段 TTS，落 mp3 并读时长 | 每段都有音频 |
| 分镜图 | 一句一镜：按句切分、逐句写画面、逐句生图（也可切回一段一图） | 每段每句都有图 |
| 成片 | 每段按句界拆成无声小镜，段内拼好再套这一段音频，最后全片拼接 | 有 mp4 |
| 发布 | 生成小红书 / X 文案（X 为 thread）、封面、置顶评论与导出包，用户自己上传 | 可导出发布包（文案合规） |

阶段不是另存的状态，是按分段字段算出来的：一段缺音频就还在「稿子」，全部有音没图是「旁白」，音图都齐是「分镜图」，有 mp4 是「成片」。这样改稿、重配、重出图之后阶段会自动往回退，不会出现「显示成片但其实少了一段音频」。

## 系列工作区

系列是一级容器，分集仍是 `items` 里的完整项目。`state.series` 只保存系列名、简介、贯穿意象和统一默认值；项目用 `seriesId + episodeNo` 归属系列。旧 `state.json` 没有 `series` 时，读取会迁移为空数组。

首页分「系列」与「单条项目」两段：系列卡显示目标时长、画幅、体裁、母题、成片/制作中/未开工数量；单条项目墙只显示 `seriesId` 为空的项目。点击系列进入系列详情，按 `episodeNo` 排列分集，可添加新集、编辑系列设置或导入已有项目。

接口 `POST /series` 支持 `create / update / attach`；`POST /create` 新增可选 `seriesId`，缺失的设置从系列默认值补齐，并在同一把 state 锁里分配下一个 `episodeNo`，并发建集不会撞号。系列设置是新建分集的默认值，不会实时覆盖已建项目。

## 长解说（1.3.0）

基准是 David 点赞的那批 YouTube 历史长解说（Genius History / The Entire War / Stickman Shogun / Ink Explainer）：一句一镜、4–6 秒一换、10 章上下、单一主角贯穿全片。和竖屏短视频不是同一种结构，所以单独一条写稿路径：

写稿拆成两步：先出大纲，界面直接改章节名/秒数/beats，再按大纲扩写。结构模板在 `src/structures.js`，现有 `entireHistory`（通史压缩）/ `ordeal`（第二人称流程）/ `dailyLife`（日常史）/ `thesis`（论点驱动）/ `povLadder`（POV 阶梯）/ `companyHistory`（公司编年）；结构在新建项目时定，生成大纲后只读。

1. **大纲**：模型先给 10–13 章，每章 60–120 秒 + 3–5 条必须讲到的具体事实（人名、年份、数字、器物）；另给一条 `coldOpen`（2–4 条 beats、20–30 秒）。章太少直接报错重试，不写残稿；正片章节只分「目标 - 冷开场秒数」，整片总长仍接近目标。`outline` / `outline/save` / `expand` 三个接口分别负责生成、保存和扩写。
2. **逐章扩写**：先单独写冷开场（2–4 句、20–30 秒，独立系统提示），再每批 3 章扩写；每章句数按 `chapter.seconds` 的字数/词数预算动态给出（每句 18–30 个汉字 / 英文 10–16 词），句号收尾——句子就是后面的分镜单位。冷开场段落的 `chapter` 是冷开场标题，排在所有正片段前面。扩写后单章短于预算 70% 会补问一次，仍短才按现状继续。
3. **旧项目补冷开场**：`cold-open` 接口只给已有长解说补片头这一段（生成 beats → 写 20–30 秒旁白 → 按句切镜），不动正片；配音和出图仍走现有「一键出片」补缺。
4. **章节推断**：`src/chapters.js` 先按章节名精确匹配，再按段文本与 `title/beats` 的 token 重叠推断，最后按段位置比例兜底。派生（`flattenShotPlan`）和 `chapterTimeline` 都用它，老项目 `chapter` 丢失时不会全并到第 1 章；`scripts/repair-chapters.js` 可批量修已有项目。
3. **按句打包成段**：一章按句子预算（4.2 字/秒）打包成 1–2 段，段是 TTS 与时间轴单位；出图仍走一句一镜。
4. **配图**：风格 `flatExplain`（粗描边、平涂、无渐变）+ `settings.character` 角色锁。角色锁插在风格段之后、内容段之前；句层分镜师提示也带角色锁，并把「下部留给字幕」换成横屏构图。
5. **风格板**：插画风格按 `assets/style-sheets/<style>.png` 生成一张无人物材质样张（不规则色块、线宽、排线）。**默认关闭**（`styleSheet: false`）：实测参考图里的圆/方/三角会被模型当成场景元素画进每一张分镜（墙上、白板、电视屏幕上反复出现）。项目显式打开 `styleSheet` 或给 `styleRef` 时才挂；`referenceImages` 把它排在参考图第一位、人物定稿图第二。`composePrompt` 在正文后追加的 `Style lock` 已带配色（暖米色 / 砖红 / 深海军蓝 / 芥末黄），不挂风格板也能稳定画风。写实/暗调不生成风格板。
6. **补段后的图片命名**：`imageNameFor(seg, shot)` 优先复用 `shot.imagePath`，没有才按 `seg.imagePrefix` 或段号生成；冷开场段固定 `imagePrefix: 'cold'`。这样补冷开场后段落 `idx` 后移，不会把第一章的 `s001-*` 覆盖；派生项目一个源前缀跨多段（如 `s001-5..8`）也不会互相覆盖。
5. **体检**：长解说的段是一章，按 4.2 字/秒算预算，不再套短视频 260 字上限；标题放宽到 45 字；一句一镜不再要求段上有 imagePrompt。

入口：新建项目选「长解说」（默认 16:9 / 18 分钟 / 90 秒一章），或选题池勾「长解说」（可选中/英文）出一份带章节骨架的题。选题池支持五种结构（`entireHistory` / `ordeal` / `dailyLife` / `thesis` / `povLadder`）和「系列」模式；系列一次给 8–10 集选题，收进池子时带 `seriesName / seriesFormat / seriesMotif`，候选的 `format / minutes / structure / language` 会带进新建项目。

## 双语派生（P0-B）

源项目必须有 `outline` 且所有 `segments[].shots[].imagePath` 都已出图。`derive` 创建兄弟项目（`derivedFrom` / `derivedMode: 'sharedShots'` / `shotPlan[]`），复制图片，启动 `derive` 任务按索引 1:1 翻译大纲（有冷开场就一起翻译）。`derive/write` 按 `shotPlan` 逐镜写目标语言旁白，每 4 镜打成一个 TTS 段；冷开场镜头的 `chapterIdx = -1`，`outlineChapterFor` 负责取冷开场 beats，排序时自然落在正片前。`shot-text` 允许按镜改词，重算段文字并清该段音频。派生项目拒绝 `segments` 的整段文字写入，避免把共用分镜清掉。

## 写作约束

稿子的提示词约束了这几件事，它们直接决定成片能不能听：

- 开篇第一句就是钩子，不铺垫、不自我介绍。
- 口语短句，有讲述腔调但不油滑；每段结尾留扣子。
- 真实人物、年代、官职、称谓必须准确；拿不准的写成模糊表述，不编造。
- 正文不写免责声明，不解释哪段是史实哪段是演绎。

画面提示词只写内容（主体、动作、环境、前景遮挡、光源方向、气氛、人数），风格后缀由插件按所选风格统一追加——所以换风格不需要重写稿。

原始材料（选题页的「原文」）最多 24000 字进 prompt（`RAW_TEXT_MAX`）：超出的部分不参与写稿，提示词里会告诉模型只用前 24000 字把稿子写完整、不要向用户索要剩余材料。

## 体检（稿子层）

把关原本全在发布层（`publish/rules.js` 管字数、时长、加权长度），稿子错了要等成片才看得见，
而那时候返工 = 重配音 + 重出图 + 重渲染。体检把判据前移到稿子层。

判据只有一份：`src/checks.js`（纯函数，不读盘、不联网）。三个入口共用它：

| 入口 | 形式 |
|---|---|
| 界面 | 稿子页右上角「体检」→ `GET /sound-picture-desk/checks?id=<项目>` |
| 命令行 | `node scripts/check.js <项目id或标题片段> [--json] [--strict] [--all]` |
| agent | 直接读上面任一入口的 JSON |

规则（`CHECK_VERSION = 2026-11-30`）：

| code | 级别 | 触发 |
|---|---|---|
| `script-empty` | warn | 还没有分段 |
| `segment-empty` | error | 某段旁白为空 |
| `segment-length` | warn | 段字数偏离目标 -40%~+45%（短视频按 `expectedSegmentChars`，长解说章段按 `chapterChars`，派生 4 镜 TTS 段按镜头数×每镜目标秒数；英文统一按词数） |
| `image-prompt` | warn | 某段没有画面描述且还没出图 |
| `duration` | warn | 估算/实测片长与 `targetMinutes` 差超过 25% |
| `title-long` | warn | 标题超过 22 字 |
| `title-hook` | info | 标题没有数字、引语、悬念标点或转折词 |
| `hype-word` | warn | 标题或旁白命中营销词表（震惊 / 史上最 / 未解之谜…） |
| `filler-word` | info | 旁白命中万能填充词（众所周知 / 毫无疑问…） |
| `material-none` | info | 没有原始材料也没有参考视频 |
| `material-truncated` | info | 材料超过 `RAW_TEXT_MAX`（24000 字），超出部分不进 prompt |

阈值都导出成常量（`LENGTH_RATIO_MIN/MAX`、`DURATION_RATIO`、`TITLE_MAX`），改判据不用翻业务代码。

退出码：`0` 通过（可能有提醒/建议）、`1` 有 error（`--strict` 时 warn 也算失败）、`2` 用法错误或找不到项目。

**没做的**：史料出处检查。项目数据里没有 `source` 字段（只有选题池的 idea 有），所以先用
`material-none` 代替——「有没有投材料」比「出处写没写」更接近真实风险。要做真正的出处核对，
得先给项目加来源字段，再把稿子里的年份/人名抽出来逐条对。

## 通道

- **文案**：DSH 当前默认模型。没有可用模型时写稿会直接报错，不静默降级。
- **旁白**：MiMo TTS，走 `chat/completions`，旁白放在 assistant 消息里，音频从 `message.audio.data` 以 base64 取回。
- **画面**：默认本机 Qwen-Image，走 OpenAI 兼容协议（`POST {endpoint}/images/generations`），本机默认 endpoint 是 `http://127.0.0.1:30021/v1`，9 秒一张左右；平台通道同协议（MiniMax `image-01` 例外，走它自己的原生接口，见下）。
- **装配**：本机 ffmpeg，每镜头优先用检测到的硬件编码器（NVENC / QSV / VideoToolbox / AMF），不可用时回退 libx264；音轨 aac 并补齐到镜头时长（`apad` + `atrim`），否则硬切拼接时音轨首尾相接、画面切点却多出 `SEGMENT_TAIL`，旁白会逐段提前。拼接用 concat demuxer 直接 copy 不重编码；本轮若发生过硬件→CPU 降级，则改为统一重编码拼接，避免混合编码流。成片流水线顺序：镜头拼接 → 片头/封面 → 字幕压制 → BGM 混音 → 响度归一（loudnorm -14 LUFS，只重编码音频）。
- **一句一镜的装配**：段内每句先用 `renderShotClip` 出一个无声小镜（帧数由句界量化到 30fps），段内 concat 成无声段视频，再用 `muxSegmentAudio` 把原段 mp3 补齐到 `segmentSpan` 套回去。旁白始终是原来那一条，不逐句重配。
- **字幕**：一句一镜的段直接用合成时算好的句界（`layoutCues` 读 `row.shots[].start/end`），不再按字数比例切；一段一图的老项目仍按句末标点切、按字数占比分配。中文按 17 个汉字一行；英文复用 `splitSentences` 的切句规则（3.5 / U.S. 不误切），按单词折行、绝不切单词中间，横屏 42 字符/行、竖屏 30 字符/行，并使用 `DejaVu Sans`。烧录用 ASS 并在文件头写死 `PlayResX/PlayResY`——不写的话 libass 按默认 384×288 排版，字号会被放大数倍、位置跑到画面外。
- **背景音乐**：`settings.bgm` 只存 `assets/bgm/` 下的裸文件名；`/state` 列出可选文件，`/bgm/<name>` 供试听（拒绝目录穿越）。渲染在字幕压制之后调 `mixBackgroundMusic`：BGM 循环到成片长度、首尾淡入淡出，`bgmDuck` 打开时以旁白轨做 sidechain 自动压低音乐。文件不存在在开渲前直接 400；混音失败保留旁白版成片并写日志。
- **YouTube 封面工坊**：`src/covers.js` 从完整标题提取短主标题、年份副标题和年数徽章，并优先选择前 3 段里含人物动作的近景，跳过空建立镜头。`renderYouTubeCover` 输出 1280×720，支持 `right` / `left` / `top` 三种排版；文字走临时 textfile 传给 ffmpeg。`publish.coverYoutube` 保存 `headline / subline / badge / style / sourceRef`，成片完成后缺文件会自动补。横屏开渲前由 `ensureYouTubeVideoCover` 把缩略图同步到 `item.cover`，发布页也可通过 `publish/cover-as-video` 单独设为首帧后重合成。
- **H3 封面底图**：`publish/cover-ai` 使用独立的 `coverImageEndpoint / coverImageModel` 和 `secrets.coverImageKey`（默认 MiniMax H3-Image），由 `buildCoverBackgroundPrompt` 按题材生成 1280×720 底图，再用 `renderYouTubeCover` 压标题；和分镜生图通道完全分开，改封面通道不影响正文画面。
- **长解说快剪**：`settings.shotMaxSeconds` 默认 0，新增长解说写 4.5。一句一镜渲染时，`planShotSlices` 把超过上限的帧数切开，每片复用同一张分镜图并重新起幅；只增加本地 ffmpeg 编码，不新增生图请求，字幕时间轴仍按原句不变。

## 服务商预设

生成图片：本机 Qwen-Image（OpenAI 兼容入口，默认 `http://127.0.0.1:30021/v1`，免密钥）、阿里云 MaaS、MiniMax（`api.minimaxi.com/v1`；国际站为 `api.minimax.io/v1`）、OpenAI 兼容。
生成声音：小米 MiMo（token-plan 入口）、小米 MiMo 公众版。

MiniMax 按模型名自动分两条协议：`image-01` / `image-01-live` 走原生 `POST /v1/image_generation`（下划线，固定 ¥0.025/张），`MiniMax-H3-Image` 系列走 OpenAI 兼容的 `POST /v1/images/generations`。原生接口的 prompt 上限 1500 字符，超限时只截内容、完整保留风格后缀。

## 通道配置与检测

设置面板分成三个页签：生成图片、生成声音、通用，点一个只显示对应内容（一个长表单滚到底才能改另一项，体验太差）。每块一个「服务商」下拉，选中即回填地址与模型，仍可手改；选「自定义」则完全手填。界面不提供单独的协议选项，服务商本身就是协议。预设只填地址与模型，密钥永远由用户自己填——预设不携带任何凭据。

检测走真实请求，因为「配了错的 key」和「没配 key」在界面上长得一样：

- 生图：`GET {endpoint}/models`，不花钱且同时验地址与密钥；本机与平台同一套（本机默认 `http://127.0.0.1:30021/v1`，免密钥也照样请求）。`image-01` 不在 `/models` 列表里，改发一个空请求体到 `/image_generation`（空请求不生成图、不计费），按返回的 `base_resp` 判密钥。服务不支持 `/models` 时明确说明「只能靠出图验证」，不假装通过。
- 旁白：实际合成一句「测试。」，返回字节数与时延；检测自带 60 秒上限，超时单独报。

失败按原因分类：401/403 是密钥问题，连接失败是地址或网络问题，404/405 是路径问题，超时单独报。

## 阶段页

六个制作页签对应六个阶段（参考图可选），一次只渲染一个；成片之后另有独立「发布」入口，不占六阶段。完成判定只认产物：①有分段、②每段有文字、③参考图全定稿（没建过算完成）、④每段有音频、⑤每段（每句）有图、⑥有成片。默认落在第一个未完成的页。配置按项目存（`item.settings`），覆盖全局设置。

「听 9 种」为每个音色合成同一句话（取第一段前 40 字）写进 `samples/`，界面给每行一个播放器。「看 N 种」用项目立意把每种风格各画一张写进 `samples/`，并排点选。两者都是后台任务，读 `item.samples`。

## 参考视频与模型

选题页可以登记 1–12 条参考视频链接。插件抓一次标题和简介（`og:title` / `<title>` / `description`），抓不到就留空——链接本身照样进写稿上下文。写稿 prompt 里明确要求「学选题角度、开场钩子、结构节奏，不照搬内容」。

写稿模型按项目存（`item.model`），可选 DSH 里已接的任何 provider/model；不选就跟随 `agentDefaultModel` 的当前选择。

模型调用保留当前选择里的 `reasoningEffort`，并按任务从模型实际支持的档位中择优：写稿、大纲和分章扩写选质量档，按句切分这类结构化任务选最低档。输出明确因 `max-tokens` 截断时，按模型输出上限扩容重取一次，不把半截正文当成功。

这个下拉是自绘的（`DropSelect`），不用原生 `<select>`：原生弹层由浏览器自己画，深色主题下常常是浅底，`option/optgroup` 只认一部分样式，模型提供商那行分组标题会亮得刺眼，各家浏览器还不一致。自绘版把弹层挂在面板自己的菜单底板上（`--dsw-specific-menu` + 背景模糊），分组标题压成三级文字色，选中项带勾，键盘 ↑↓/Home/End/Enter/Esc 全通。

## 写稿与配图（两个独立任务）

写稿和出图不是一件事，分属「稿子」和「分镜图」两个页签，各自一个后台任务：

- `startScript`（任务 kind `script`）只做三件事：调模型写稿、把新稿原子落盘、清掉旧 `images/` 并立刻重建目录（换稿后旧图不再被引用；先落盘再清图，落盘失败不会把旧图先删掉）。任务总数固定 1，进度条只反映写稿这一步，出图不在这个任务里。
- 出图是「分镜图」页的独立任务 `startImages`（kind `image`），任务总数 = 本次真正要出的张数：生成 `s001.png…` / `s001-1.png…`，每次写回 `segment.imagePath` / `shot.imagePath` 与 `imageAt`。整页「补缺图」默认跳过已有图，只画没出过的；「全部重出图」传 `force: true` 才覆盖；单段「重出本段」传该段的 `only`，覆盖该段已有画面。默认 3 路并发；单张遇到 500/限流/超时会退避重试两次。永久失败的那张写 `shot.error`/`segment.error`，本轮继续画完剩下的，最后任务报错；已经落盘的图保留，再点「补缺图」只补失败的几张。模型返回横图不算失败，只提示重出。

## 参考图（人物锚点）

`item.anchors`：`{id, name, kind: person|scene, desc, keywords[], candidates[], approved, source: extract|manual|upload}`。来源三条：模型提取、手动只写描述、手动上传照片。描述用形状写清服制与特征（避免只写朝代名导致画面漂移）。

- **提取是后台任务**：`anchors/extract` 不再同步等模型，而是 `startTask(id, 'anchor-extract', …)` 后立即返回 `{task}`；`/state` 轮询显示「正在读稿 / 模型已写 N 字」，完成后 anchors 随状态刷新出现。单次模型调用仍有 3 分钟上限（超时写入 `task.error`），用户点停止走任务取消，两者都不会再把「还在跑」误报成 60 秒请求超时。

- **文字层**：`anchorHint(item, prompt)` 先找 prompt 里点名的条目（名字或 `keywords`）；点名了就只拼这些，没点名就不拼（不再按「他/一名」这类泛称宽匹配）。这样中国守军与日军士兵不会同时出现在一条约束里。
- **图像层**：`referenceImages(item, prompt, dirs, settings)` 只挂 `kind: 'person'` 且已定稿（`approved` 是相对项目目录的图片路径，提取生成与上传都算）的图，且只在 prompt 点名该人物时使用，每镜最多 1 张；项目设置 `anchorRefs: false` 可整体关闭（分镜图页「定稿人物当参考图」）。场景图不当参考（会连构图/光线一起锁死）。当前仅本机 Qwen 生效：`images.js` 的 `generateLocalReference` 走原生 `POST {base}/generate`（JSON，`images` 传绝对路径，`return_b64`），不是 OpenAI 兼容端点；失败自动退回纯文生图，不阻断出图。平台通道仍只有文字层，`generateImage` 里直接忽略 references。
- 手动上传通过 `anchors/add`（JSON 里的 data URL，png/jpeg/webp/gif，上限 8MB）落成 `anchors/manual-*.png`，同时作为该条的 `approved`。上传图会强烈影响构图，适合军装/形制必须准确的镜头。

## 导出

成片页可以把 mp4 和 srt 复制到指定目录（留空则 `~/Downloads`），文件名取项目标题并清掉路径非法字符。

## 发布：YouTube（P0-C）

长解说只出 YouTube；短视频仍出小红书 / X。平台由 `platformsForFormat()` 按体裁决定，`publish.json` 里显式带 `youtube` 的 targets 不会被老归一化吞掉。

- **章节**：`chapterTimeline()` 与 `layoutCues` 共用 `segmentSpan`、转场 overlap、片头/封面 offset；第一章固定 0:00，有片头/封面时补一条 Intro。模型只写描述正文，章节时间戳由 host 注入，避免编时间。
- **缩略图**：`makeYouTubeCover()` 复用 `renderCoverImage` 出 1280×720，单独存 `publish.coverYoutube`，不覆盖小红书 3:4 封面。
- **导出**：`exports/<stamp>/youtube/` 带 `video.mp4`、`thumbnail-1280x720.png`、`chapters.txt`、`subtitles.srt`、`copy.md`；README/checklist 提示上传页勾选 Altered content。
- **校验**：标题 ≤100 字符、描述 ≤5000 字符、标签 3–15 个且合计 ≤500 字符会阻断导出；章节不足 3 条或不是 0:00 只提醒，不挡导出。

## 英文声线

`src/tts.js` 的 `MINIMAX_VOICES_EN` 是 2026-12 从 MiniMax 官方 System Voice ID List 核对过的英文声线（`English_expressive_narrator`、`English_Trustworth_Man`、`English_WiseScholar` 等）。`voicesFor(provider, language)` 按项目语言返回列表；`synthesize` 对 MiniMax 带 `language_boost`，并允许预置以外的 voice id（自定义/克隆声线）。MiMo 未预置英文声线，界面会提示换 MiniMax 或填自定义 id。

## 发布（V1）

成片之后有独立的「发布」入口，只做发布包，不登录平台：小红书 / X 两个平台。

- 文案：顶部两个平台页签切换，每页「一键生成」只生成当前平台版本；小红书标题 ≤20 字、正文 ≤1000、话题 ≤10、置顶评论 ≤1000，X 为主帖 + 回复 thread、每条 ≤280 加权字符（CJK 2、URL 23）。超限自动带反馈重试一次，仍超限在页面标红并挡住导出；模型漏掉某平台时保留该平台旧文案。输入停止约 1 秒自动保存，生成前也会先保存。
- 素材派生：X 可按分段起点切 ≤60 秒主帖；小红书可把封面 + 分镜说明生成 10 张 3:4 图文卡片。两者都进导出包。
- 按意见修改：标题 / 正文 / 封面大字可单独提意见，模型只改勾选字段并返回提案，界面对比后采用才写回；已采用的版本可回滚。封面另支持换底图和底部/顶部、字号。
- 修订记录：`publish.json` 的 `revisions` 保存 before/after、意见、状态（proposed / accepted / rejected / reverted），最多 30 条。
- 封面：复用 `renderCoverImage()` 出 1080×1440，单独存 `publish.cover`，不覆盖成片首帧的 `item.cover`。
- 发布包：`projects/<id>/exports/<stamp>/`，每平台一个子目录（video / copy.md；X 有切片时带 video-60s.mp4；小红书有 cards/、comment.md；封面有则带），外加 README / checklist / manifest（含 sha256）。先写临时目录再 rename，导出文件用 copy 而不是硬链接，旧包不会随后续重渲染变化。
- 数据：`projects/<id>/publish.json`（独立原子写锁），不写 `state.json`。
- 导出走媒体路由（`MEDIA_DIRS` 含 `exports`），远程 Web 不依赖本机目录。
- 任务：文案生成用现有 jobs 队列，kind `publish-copy`，可停止。
- 已知：不做自动填表 / 自动发布 / 打 zip；平台规则以 `src/publish/rules.js` 的 `RULE_VERSION` 为准。

## 助手（界面暂无入口）

右侧 300px 常驻对话栏已按需求从界面移除（`client.js` 里 `ChatPanel` 保留但不再渲染）；Host 的 `chat` / `chat/clear` 接口和 `chat.js` 逻辑仍在，接口仍可达。每次对话把当前项目的分段（含 id、旁白、画面描述、配音状态）和最近六条**同一项目**的对话一起给模型，要求它返回 `{reply, segments}`。

- 对话记录写入时带 `itemId`，读历史按项目过滤；没有 `itemId` 的旧记录按兼容保留。
- `reply` 直接显示。
- `segments` 只按 id 命中已有段落；文字变了清 `audioPath`/`audioSecs`，画面描述变了清 `imagePath`，并清空 `render`、阶段自动回退。没提到的段落不动。
- 模型返回不了 JSON 时退化成纯文本回复，不报错。
- `chat/clear` 仍清空全部对话（不按项目区分）——界面没有入口，这条限制暂时不影响使用。

## 密钥

只存在 `$DSH_HOME/sound-picture-desk/secrets.json`，权限 0600，不进 `state.json`、不进日志、不回显。设置页的输入框是只写不读的：保存后只显示「已配置」。首次启动会从 `~/.story-video/secrets.env` 导入一次。

## 已知限制

- 不做口型、不做音效库 / 多轨混音（只支持一条 BGM）、不做多角色对白。
- 一次一个任务；同一项目并发请求返回 409。
- 画面比例可以在项目里改，但已有图片不会自动重出。
- 字幕烧录需要系统字体：中文用 `WenQuanYi Zen Hei`，英文用 `DejaVu Sans`；缺字体时压字幕这一步会失败（整次合成报错，上一版成片保留）。只想拿 SRT 就把「字幕压进画面」关掉再合成。
- 一句一镜的句界是「静音检测 + 句长权重」推断的，不是 TTS 返回的逐字时间戳；个别句子可能早/晚 0.2–0.5 秒，但每次切换都落在停顿里。一段一图的老项目仍按字数比例估字幕。
- 发布只生成发布包，不登录平台、不代发。

## 字幕时间轴

字幕必须和成片的真实时间轴逐帧对齐，否则越到后面差得越多。三个偏移源都要算进去：

| 源 | 影响 | 处理 |
|---|---|---|
| 每段视频 = 音频 + `SEGMENT_TAIL`(0.25s) | N 段累积 +0.25N 秒 | `layoutCues` 用同一个 `segmentSpan()` |
| 转场 `xfade` 相邻两段重叠 | 每处缩短 `fadeSeconds` | 每段之后 `cursor -= overlap` |
| 片头标题卡 | 整片后移 `INTRO_SECONDS` | 所有时间戳 `+ offset` |

`renderShot`/`renderShotClip` 和 `layoutCues` 共用 `segmentSpan()`，任何一处改口径必须同步改另一处。一句一镜的段在合成前用 `probePauses` + `planCuts` 算一次句界，合成和字幕共用这份结果。

历史 bug：早期 `layoutCues` 只按 `audioSecs` 累加，没算 0.25 秒尾巴——
23 段的项目字幕会提前 5.75 秒，表现为「后面字幕比旁白快」。
