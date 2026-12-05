import test from 'node:test'
import assert from 'node:assert/strict'
import { SHOT_SIZES, buildShotPrompt, normalizeShots } from '../src/shots.js'

test('buildShotPrompt 带上原文与上一段构图', () => {
  const msg = buildShotPrompt({ text: '阿塔瓦尔帕坐在肩舆上。', prevImage: '广场全景' })
  assert.match(msg, /阿塔瓦尔帕/)
  assert.match(msg, /广场全景/)
  assert.match(msg, /别重复/)
})

test('normalizeShots 丢掉空描述、限制条数', () => {
  const shots = normalizeShots({ shots: [
    { desc: '全景', shot: 'wide' },
    { desc: '', shot: 'close' },
    { desc: '特写', shot: 'close' },
    { desc: '中景', shot: 'medium' },
    { desc: '超出的', shot: 'wide' },
  ] }, 3)
  assert.equal(shots.length, 3)
  assert.equal(shots[0].shot, 'wide')
})

test('相邻同景别会被换掉', () => {
  const shots = normalizeShots({ shots: [
    { desc: 'A', shot: 'medium' },
    { desc: 'B', shot: 'medium' },
    { desc: 'C', shot: 'medium' },
  ] })
  assert.equal(shots.length, 3)
  for (let i = 1; i < shots.length; i += 1) {
    assert.notEqual(shots[i].shot, shots[i - 1].shot, `第 ${i} 镜和上一镜撞了景别`)
  }
})

test('非法景别回落 medium，reuse 只认 true', () => {
  const shots = normalizeShots({ shots: [
    { desc: 'A', shot: 'ultra-wide', reuse: 'yes' },
    { desc: 'B', shot: 'close', reuse: true },
  ] })
  assert.equal(shots[0].shot, 'medium')
  assert.equal(shots[0].reuse, false)
  assert.equal(shots[1].reuse, true)
})

test('乱输入不炸', () => {
  assert.deepEqual(normalizeShots(null), [])
  assert.deepEqual(normalizeShots({ shots: 'nope' }), [])
  assert.deepEqual(normalizeShots({ shots: [null, 1, 'x'] }), [])
  assert.ok(SHOT_SIZES.includes('wide'))
})

test('分镜三段（光/骨架/背景）被解析并拼成分段提示词', () => {
  const shots = normalizeShots({
    shots: [{
      text: '波兰人夜袭电台',
      shot: 'wide',
      desc: '六个士兵冲向砖房',
      lighting: 'deep blue night, only the window glows',
      frame: 'horizon above the middle, hut a quarter of the width',
      background: 'steel lattice mast behind the roof',
      reuse: false,
    }],
  }, 3)
  assert.equal(shots.length, 1)
  const shot = shots[0]
  assert.equal(shot.desc, '六个士兵冲向砖房', 'desc 保持简短，给界面看')
  assert.match(shot.prompt, /^Lighting: deep blue night/)
  assert.match(shot.prompt, /Frame: horizon above the middle/)
  assert.match(shot.prompt, /Subject: 六个士兵冲向砖房/)
  assert.match(shot.prompt, /Background: steel lattice mast/)
})

test('reuse 的评论句不拼分段，prompt 回落到 desc', () => {
  const shots = normalizeShots({
    shots: [{ text: '真正的转折在这里', shot: 'medium', desc: '沿用上一镜', reuse: true }],
  }, 3)
  assert.equal(shots[0].prompt, '沿用上一镜')
})

test('缺三段时只用 Subject 一段，不产生空行', () => {
  const shots = normalizeShots({
    shots: [{ text: 'x', shot: 'close', desc: '一盏台灯' }],
  }, 3)
  assert.equal(shots[0].prompt, 'Subject: 一盏台灯')
})


test('一句一镜：批次输入带句子序号，逐句清洗按句数补齐', async () => {
  const { buildSentenceBatchPrompt, normalizeSentencePrompts } = await import('../src/shots.js')
  const requested = [
    { idx: 0, text: 'A。B。', sentences: ['A。', 'B。'] },
    { idx: 1, text: 'C。', sentences: ['C。'] },
  ]
  const prompt = buildSentenceBatchPrompt(requested)
  assert.match(prompt, /\[0\] A。/)
  assert.match(prompt, /\[1\] B。/)
  const got = normalizeSentencePrompts({ segments: [{ idx: 0, prompts: [' 一 ', '二'] }] }, requested)
  assert.deepEqual(got.get(0), ['一', '二'])
  assert.equal(got.has(1), false)
})

test('模型漏给某句时只用这一句旁白兜底，不复制整段描述', async () => {
  const { fallbackSentencePrompt } = await import('../src/shots.js')
  const base = '竖屏构图，帐中近景，一人立起，身后数人仰头看他，案上有刀鞘与羊骨。'
  // 漏句时用这一句自己的旁白，而不是「句子 + 整段描述」→ 避免连续几张同一个画面
  assert.equal(fallbackSentencePrompt('说完，把酒碗一放。', base), '说完，把酒碗一放。')
  // 没有旁白时才退回段提示词
  assert.equal(fallbackSentencePrompt('', base), base)
  assert.equal(fallbackSentencePrompt('   ', '  一句话  '), '一句话')
})

test('逐句提示词支持结构化字段，拼成带标签的自包含生图指令', async () => {
  const { normalizeSentencePrompts } = await import('../src/shots.js')
  const requested = [{ text: 'A。B。', sentences: ['A。', 'B。'] }]
  const got = normalizeSentencePrompts({
    segments: [{
      idx: 0,
      prompts: [
        {
          frame: '横屏中景，机位齐胸，主体占画面三分之一',
          subject: '班超，四十岁上下，瘦长脸、短硬络腮胡，黑帻束发，靛青长袍外披赭褐短襦，右手攥住侍者手腕',
          environment: '昏暗土屋，土墙、木柱',
          foreground: '土墙与木柱分列两侧',
          light: '窗洞日光从左侧射入，暖白',
        },
        // 老格式纯字符串仍然兼容
        '一名侍者端着食盘，胡饼倾斜欲落',
      ],
    }],
  }, requested)
  const [first, second] = got.get(0)
  assert.match(first, /^Frame: 横屏中景/)
  assert.match(first, /Subject: 班超/)
  assert.match(first, /Environment: 昏暗土屋/)
  assert.match(first, /Foreground: 土墙与木柱/)
  assert.match(first, /Light: 窗洞日光/)
  assert.equal(second, '一名侍者端着食盘，胡饼倾斜欲落')
})

test('结构化字段缺项时不产生空标签，超长字段按上限截断', async () => {
  const { normalizeSentencePrompts } = await import('../src/shots.js')
  const got = normalizeSentencePrompts({
    segments: [{ idx: 0, prompts: [{ subject: '主'.repeat(400) }] }],
  }, [{ sentences: ['A。'] }])
  const out = got.get(0)[0]
  assert.match(out, /^Subject: /)
  assert.doesNotMatch(out, /Frame:|Environment:|Foreground:|Light:/)
  assert.ok(out.length <= 800, `长度 ${out.length}`)
})

test('漏句检测与补问合并：新给的优先，没给的保留旧值', async () => {
  const { missingSentenceIndexes, mergeSentencePrompts } = await import('../src/shots.js')
  assert.deepEqual(missingSentenceIndexes(['a', '', '  ', 'd'], 5), [1, 2, 4])
  assert.deepEqual(mergeSentencePrompts(['a', '', 'c'], ['', 'b']), ['a', 'b', 'c'])
  assert.deepEqual(mergeSentencePrompts(undefined, ['x']), ['x'])
})

test('参考图描述里的「调整：」指令剥掉，不把修改意见当画面内容', async () => {
  const { visualAnchorDesc } = await import('../src/shots.js')
  assert.equal(visualAnchorDesc('洛阳城，夯土城墙。。调整：不够繁华，不像一个都城。'), '洛阳城，夯土城墙。')
  assert.equal(visualAnchorDesc('疏勒城，土坯城墙。调整：没有见到绿洲'), '疏勒城，土坯城墙。')
  assert.equal(visualAnchorDesc('疏勒城，土坯城墙'), '疏勒城，土坯城墙')
  assert.equal(visualAnchorDesc('调整：全是修改意见'), '')
  assert.equal(visualAnchorDesc(''), '')
})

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

test('构图改写只换构图短语，不吃掉同一行后面的主体与光线', async () => {
  const { normalizeFraming } = await import('../src/shots.js')
  // 逐句提示词是逗号串、没有句号：替换只能碰「竖屏构图」这一段，后面的内容必须原样留着
  assert.equal(
    normalizeFraming('中景，主体偏中上，竖屏构图，无文字，一位老者坐在桌前，窗光从左来', { horizontal: true }),
    '中景，主体偏中上，横屏 16:9 构图，主体居中，四周留出空间，无文字，一位老者坐在桌前，窗光从左来',
  )
  assert.equal(
    normalizeFraming('Frame: 中景，机位平视，竖屏构图，主体占画面三分之一', { horizontal: true }),
    'Frame: 中景，机位平视，横屏 16:9 构图，主体居中，四周留出空间，主体占画面三分之一',
  )
  // 紧跟构图短语的纯套话仍然清掉，句号保留，不额外塞标点
  assert.equal(
    normalizeFraming('竖屏构图，主体偏中上，画面下部留给字幕。', { horizontal: true }),
    '横屏 16:9 构图，主体居中，四周留出空间。',
  )
})

test('分镜提示词不冒充逐句结构化提示词，出图时角色锁仍会注入', async () => {
  const { shouldAttachCharacter } = await import('../src/images.js')
  const { buildPrompt } = await import('../src/images.js')
  const shot = normalizeShots({
    shots: [{
      text: 'x',
      shot: 'wide',
      desc: 'a general on the wall',
      lighting: 'dawn',
      frame: 'low angle',
      background: 'mountains',
    }],
  }, 3)[0]
  const prompt = buildPrompt(shot.prompt, 'cinematic')
  // 分镜提示词也用 Frame/Subject 排版，但那只是标签，没写过人物外貌
  assert.match(prompt, /(^|\n)Frame: low angle/)
  assert.equal(shouldAttachCharacter(prompt), true)
  // 真正的逐句结构化提示词（带 Environment/Light）仍然跳过角色锁
  const sentence = 'Frame: 中景\nSubject: 班超握住刀柄\nEnvironment: 土屋\nLight: 窗光从左侧进来'
  assert.equal(shouldAttachCharacter(sentence), false)
})
