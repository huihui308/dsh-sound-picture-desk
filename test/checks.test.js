// 稿子体检的判据回归：只测纯函数，不碰文件也不调模型。
import test from 'node:test'
import assert from 'node:assert/strict'
import { DURATION_RATIO, LENGTH_RATIO_MAX, summarize, runChecks } from '../src/checks.js'
import { expectedSegmentChars } from '../src/script.js'

const EXPECTED = expectedSegmentChars(20) // 段长 20 秒 → 84 字

function seg(index, text = '字'.repeat(EXPECTED), extra = {}) {
  return {
    id: `seg_${index}`,
    idx: index,
    text,
    imagePrompt: '一个穿圆领袍的人站在城门口',
    audioPath: `audio/s00${index}.mp3`,
    audioSecs: 20,
    imagePath: null,
    ...extra,
  }
}

function item(overrides = {}) {
  return {
    id: 'bk_test',
    title: '玄武门那一夜：3 条人命',
    topic: '玄武门',
    rawText: '《旧唐书》记载……',
    targetMinutes: 1,
    settings: { segmentSeconds: 20 },
    segments: [seg(1), seg(2), seg(3)],
    render: null,
    ...overrides,
  }
}

const codes = result => result.issues.map(row => row.code)

test('长解说大纲没有冷开场：体检给一条建议', () => {
  const result = runChecks(item({
    format: 'long',
    settings: { format: 'long', segmentSeconds: 90 },
    outline: { chapters: [{ title: '第一章', seconds: 90, beats: ['a'] }] },
    segments: [],
  }), { format: 'long', segmentSeconds: 90 })
  assert.ok(codes(result).includes('cold-open-missing'))
  assert.equal(result.ok, true)
})

test('长解说没有 BGM：体检给一条建议；选了 BGM 就不报', () => {
  const base = {
    format: 'long',
    settings: { format: 'long', segmentSeconds: 90 },
    outline: { coldOpen: { title: '冷开场', seconds: 25, beats: ['hook'] }, chapters: [{ title: '第一章', seconds: 90, beats: ['a'] }] },
    segments: [],
  }
  const dry = runChecks(item(base), { format: 'long', segmentSeconds: 90 })
  assert.ok(codes(dry).includes('no-bgm'), JSON.stringify(codes(dry)))

  const withBgm = runChecks(item(base), { format: 'long', segmentSeconds: 90, bgm: 'warm.mp3' })
  assert.ok(!codes(withBgm).includes('no-bgm'), JSON.stringify(codes(withBgm)))
})

test('派生项目的 4 镜 TTS 段按镜头预算算，不再每段误报超短', () => {
  const shots = Array.from({ length: 4 }, (_, i) => ({ id: `shot_${i}`, imagePath: `images/s001-${i + 1}.png` }))
  const result = runChecks(item({
    format: 'long',
    language: 'zh',
    derivedMode: 'sharedShots',
    settings: { format: 'long', segmentSeconds: 90 },
    shotPlan: shots.map(shot => ({ ...shot, targetSeconds: 5 })),
    outline: { coldOpen: { title: '冷开场', seconds: 25, beats: ['hook'] }, chapters: [{ title: '第一章', seconds: 90, beats: ['a'] }] },
    segments: [seg(1, '字'.repeat(84), { shots, audioSecs: 20, chapter: '第一章' })],
  }), { format: 'long', segmentSeconds: 90 })
  assert.ok(!codes(result).includes('segment-length'), JSON.stringify(result.issues.filter(row => row.code === 'segment-length')))
})

test('英文短视频体检按词数而不是字符数', () => {
  const result = runChecks(item({
    language: 'en',
    settings: { segmentSeconds: 20 },
    segments: [seg(1, 'This is a fifty two word English narration segment written for twenty seconds of speech. '.repeat(5).trim(), { audioSecs: 20 })],
  }), { segmentSeconds: 20 })
  assert.ok(!codes(result).includes('segment-length'), JSON.stringify(result.issues.filter(row => row.code === 'segment-length')))
})

test('插画风格的提示词带写实词：体检提示风格漂移', () => {
  const result = runChecks(item({
    format: 'long',
    settings: { format: 'long', segmentSeconds: 90, visualStyle: 'flatExplain', shotMode: 'sentence' },
    segments: [seg(1, '字'.repeat(100), {
      shots: [{ id: 's1', text: '一句话', prompt: 'Frame: 特写，50mm，景深很浅\nSubject: 一个人的脸' }],
    })],
    outline: { coldOpen: { title: '冷开场', seconds: 25, beats: ['hook'] }, chapters: [{ title: '第一章', seconds: 90, beats: ['a'] }] },
  }), { format: 'long', segmentSeconds: 90, visualStyle: 'flatExplain' })
  assert.ok(codes(result).includes('style-drift'), JSON.stringify(result.issues.map(row => row.code)))
})

test('写实风格不提示风格漂移', () => {
  const result = runChecks(item({
    format: 'long',
    settings: { format: 'long', segmentSeconds: 90, visualStyle: 'cinematic', shotMode: 'sentence' },
    segments: [seg(1, '字'.repeat(100), {
      shots: [{ id: 's1', text: '一句话', prompt: 'Frame: 特写，50mm，景深很浅\nSubject: 一个人的脸' }],
    })],
    outline: { coldOpen: { title: '冷开场', seconds: 25, beats: ['hook'] }, chapters: [{ title: '第一章', seconds: 90, beats: ['a'] }] },
  }), { format: 'long', segmentSeconds: 90, visualStyle: 'cinematic' })
  assert.ok(!codes(result).includes('style-drift'))
})

test('派生项目的段全标成同一章：体检提醒章节塌陷', () => {
  const result = runChecks(item({
    format: 'long',
    derivedMode: 'sharedShots',
    settings: { format: 'long', segmentSeconds: 90 },
    outline: {
      chapters: [
        { title: '第一章', seconds: 90, beats: ['a'] },
        { title: '第二章', seconds: 90, beats: ['b'] },
      ],
    },
    segments: [
      seg(1, '字'.repeat(100), { chapter: '第一章', shots: [{ id: 's1', imagePath: 'images/s001-1.png' }] }),
      seg(2, '字'.repeat(100), { chapter: '第一章', shots: [{ id: 's2', imagePath: 'images/s002-1.png' }] }),
    ],
    shotPlan: [
      { imagePath: 'images/s001-1.png', targetSeconds: 5 },
      { imagePath: 'images/s002-1.png', targetSeconds: 5 },
    ],
  }), { format: 'long', segmentSeconds: 90 })
  assert.ok(codes(result).includes('chapter-collapse'), JSON.stringify(result.issues.map(row => row.code)))
})

test('长解说大纲有冷开场：不再提示', () => {
  const result = runChecks(item({
    format: 'long',
    settings: { format: 'long', segmentSeconds: 90 },
    outline: {
      coldOpen: { title: '冷开场', seconds: 25, beats: ['hook'] },
      chapters: [{ title: '第一章', seconds: 90, beats: ['a'] }],
    },
    segments: [],
  }), { format: 'long', segmentSeconds: 90 })
  assert.ok(!codes(result).includes('cold-open-missing'))
})

test('干净的稿子：零问题，ok 为真', () => {
  const result = runChecks(item(), { segmentSeconds: 20 })
  assert.deepEqual(result.issues.map(row => row.code), [])
  assert.equal(result.ok, true)
  assert.deepEqual(result.counts, { error: 0, warn: 0, info: 0 })
})

test('段长对不上：比目标短很多时报 segment-length', () => {
  const result = runChecks(item({ segments: [seg(1, '太短了')] }), { segmentSeconds: 20 })
  const issue = result.issues.find(row => row.code === 'segment-length')
  assert.ok(issue)
  assert.equal(issue.level, 'warn')
  assert.equal(issue.segmentNo, 1)
  assert.match(issue.detail, /84 字/)
})

test('段长容差：刚好落在边界内不报', () => {
  const short = Math.round(EXPECTED * (LENGTH_RATIO_MAX - 0.05))
  const result = runChecks(item({ segments: [seg(1, '字'.repeat(short))] }), { segmentSeconds: 20 })
  assert.equal(codes(result).includes('segment-length'), false)
})

test('空段：是错误，不是提醒', () => {
  const result = runChecks(item({ segments: [seg(1, '   ')] }), { segmentSeconds: 20 })
  const issue = result.issues.find(row => row.code === 'segment-empty')
  assert.ok(issue)
  assert.equal(issue.level, 'error')
  assert.equal(result.ok, false)
})

test('没有画面描述：提醒；已经有图的段不再提醒', () => {
  const missing = runChecks(item({ segments: [seg(1, '字'.repeat(EXPECTED), { imagePrompt: '' })] }), { segmentSeconds: 20 })
  assert.ok(missing.issues.some(row => row.code === 'image-prompt'))

  const drawn = runChecks(item({
    segments: [seg(1, '字'.repeat(EXPECTED), { imagePrompt: '', imagePath: 'images/s001.png' })],
  }), { segmentSeconds: 20 })
  assert.equal(codes(drawn).includes('image-prompt'), false)
})

test('时长差太多：报 duration；成片已有则认成片时长', () => {
  const far = runChecks(item({ segments: [seg(1)] }), { segmentSeconds: 20 })
  assert.ok(far.issues.some(row => row.code === 'duration'))

  // 目标 1 分钟，成片 60 秒：即使分段只有 20 秒也不该报
  const rendered = runChecks(item({
    segments: [seg(1)],
    render: { path: 'renders/v.mp4', secs: 60 },
  }), { segmentSeconds: 20 })
  assert.equal(codes(rendered).includes('duration'), false)
})

test('时长容差按 DURATION_RATIO 走', () => {
  const target = 60
  const inside = runChecks(item({
    segments: [seg(1, '字'.repeat(EXPECTED), { audioSecs: target * (1 + DURATION_RATIO - 0.01) })],
  }), { segmentSeconds: 20 })
  assert.equal(codes(inside).includes('duration'), false)
})

test('英文暂无配音时按词速估时长，不再按字符数误报 duration', () => {
  // 40 秒 × 2.6 词/秒 = 104 词，段长刚好；8 段共 5 分 20 秒，与目标 5 分钟在容差内
  const text = Array.from({ length: 104 }, (_, i) => `word${i}`).join(' ')
  const segments = Array.from({ length: 8 }, (_, i) => seg(i, text, { audioSecs: 0 }))
  const result = runChecks(item({
    language: 'en',
    title: 'A night: 3 lives',
    targetMinutes: 5,
    settings: { segmentSeconds: 40 },
    segments,
  }), { segmentSeconds: 40 })
  assert.equal(codes(result).includes('segment-length'), false)
  assert.equal(codes(result).includes('duration'), false)
})

test('标题：过长、无钩子、营销词各报一条', () => {
  const result = runChecks(item({
    // 24 字、没有数字/引语/转折，且踩了「最伟大」
    title: '最伟大的皇帝'.repeat(4),
    segments: [seg(1), seg(2), seg(3)],
  }), { segmentSeconds: 20 })
  assert.ok(codes(result).includes('title-long'))
  assert.ok(codes(result).includes('title-hook'))
  assert.ok(codes(result).includes('hype-word'))
})

test('营销词与填充词落到具体段落', () => {
  const result = runChecks(item({
    title: '玄武门那一夜：3 条人命',
    segments: [
      seg(1, '字'.repeat(EXPECTED) + '震惊朝野'),
      seg(2, '字'.repeat(EXPECTED) + '众所周知'),
      seg(3),
    ],
  }), { segmentSeconds: 20 })
  const hype = result.issues.find(row => row.code === 'hype-word')
  const filler = result.issues.find(row => row.code === 'filler-word')
  assert.equal(hype.segmentNo, 1)
  assert.equal(hype.level, 'warn')
  assert.equal(filler.segmentNo, 2)
  assert.equal(filler.level, 'info')
})

test('材料：没投材料是 info；超过上限提示截断', () => {
  const none = runChecks(item({ rawText: '', references: [] }), { segmentSeconds: 20 })
  assert.equal(none.issues.find(row => row.code === 'material-none')?.level, 'info')

  const big = runChecks(item({ rawText: '字'.repeat(24001) }), { segmentSeconds: 20 })
  assert.ok(big.issues.some(row => row.code === 'material-truncated'))
})

test('没有稿子：只报 script-empty，不逐段报错', () => {
  const result = runChecks(item({ segments: [] }), { segmentSeconds: 20 })
  assert.deepEqual(codes(result), ['script-empty'])
})

test('问题超过 60 条：先按全量统计，再按严重度截断，error 不会被截掉', () => {
  // 31 段各 2 条 warn（段长 + 营销词），后面两段空旁白各 1 条 error，
  // 第 61 条之后才是 error：截断顺序错了就会把错误切掉、判成通过。
  const segments = Array.from({ length: 31 }, (_, i) => seg(i, '震惊'))
  segments.push(seg(31, '   '), seg(32, '   '))
  const result = runChecks(item({ segments }), { segmentSeconds: 20 })
  assert.equal(result.issues.length, 60)
  assert.equal(result.ok, false)
  assert.equal(result.counts.error, 2)
  assert.ok(result.counts.warn > 60, `warn 要按全量统计，实际 ${result.counts.warn}`)
  assert.deepEqual(result.issues.slice(0, 2).map(row => row.level), ['error', 'error'])
  assert.ok(result.issues.some(row => row.code === 'segment-empty'))
})

test('summarize 只列非零项', () => {
  assert.equal(summarize({ counts: { error: 0, warn: 0, info: 0 } }), '没发现问题')
  assert.equal(summarize({ counts: { error: 1, warn: 2, info: 0 } }), '1 处错误 · 2 处提醒')
})

test('长解说：一章 400 字不算「拖长」，标题 30 字也不报长', () => {
  const text = '字'.repeat(400)
  const result = runChecks({
    id: 'bk_long',
    title: '整个日本战国史，为什么统一天下的是德川家康',
    topic: '日本战国',
    format: 'long',
    targetMinutes: 15,
    settings: { segmentSeconds: 90, shotMode: 'sentence' },
    segments: Array.from({ length: 10 }, (_, i) => ({
      id: `seg_${i}`, idx: i, text, imagePrompt: '', audioPath: '', audioSecs: 0, imagePath: null,
    })),
    render: null,
  }, { segmentSeconds: 90, shotMode: 'sentence' })
  const list = codes(result)
  assert.ok(!list.includes('segment-length'), '长段不该被判字数对不上')
  assert.ok(!list.includes('title-long'), '长解说标题 30 字不该报长')
  assert.ok(!list.includes('image-prompt'), '一句一镜时长段没有 imagePrompt 是正常的')
})

test('长解说：章节字数真离谱时仍然报', () => {
  const result = runChecks({
    id: 'bk_long2',
    title: '整个日本史',
    format: 'long',
    targetMinutes: 15,
    settings: { segmentSeconds: 90, shotMode: 'sentence' },
    segments: [{ id: 's1', idx: 0, text: '字'.repeat(1200), imagePrompt: '', audioPath: '', audioSecs: 0, imagePath: null }],
    render: null,
  }, { segmentSeconds: 90, shotMode: 'sentence' })
  assert.ok(codes(result).includes('segment-length'))
})
