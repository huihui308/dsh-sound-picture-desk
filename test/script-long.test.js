import test from 'node:test'
import assert from 'node:assert/strict'
import { buildChapterBatchPrompt, buildOutlinePrompt, buildOutlineSystem, chapterChars, expandOutline, generateOutline, normalizeOutline, packChapterSegments, userPrompt, writeColdOpenSegment, writeLongScript } from '../src/script.js'

const outlineJson = JSON.stringify({
  title: '整个日本史',
  angle: '从绳文到平成，一条线讲完',
  chapters: Array.from({ length: 10 }, (_, i) => ({
    title: `第 ${i + 1} 章`,
    seconds: 90,
    beats: ['具体事实一', '具体事实二'],
  })),
})

const chapterJson = JSON.stringify({
  chapters: [0, 1, 2].map(idx => ({
    idx,
    text: '一句画面。第二句也是具体事实。第三句给出数字。第四句留个扣子。',
    image: '一个村落在河边，晨雾',
  })),
})

function fakeCtx(responses) {
  let call = 0
  const calls = []
  const requests = []
  return {
    calls,
    requests,
    get(name) {
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'fake' }) }
      if (name !== 'llm') return null
      return {
        prepareCall: async (config, _signal, configure) => {
          const resolved = configure
            ? configure({}, { reasoning: { efforts: ['low', 'high', 'max'].map(id => ({ id, name: id })) } })
            : config
          calls.push(resolved)
          return {
            config: resolved,
            stream: async function* (request) {
              requests.push(request)
              const text = responses[Math.min(call, responses.length - 1)]
              call += 1
              yield { type: 'text-delta', text }
              yield { type: 'finish', reason: { kind: 'stop' } }
            },
          }
        },
      }
    },
  }
}

test('normalizeOutline：总秒数按目标重分配', () => {
  const plan = normalizeOutline({ title: 'x', chapters: Array.from({ length: 10 }, () => ({ title: '章', seconds: 90, beats: ['a'] })) }, { minutes: 10 })
  assert.equal(plan.chapters.length, 10)
  const sum = plan.chapters.reduce((total, row) => total + row.seconds, 0)
  assert.ok(Math.abs(sum - 600) <= 20, `总秒数应接近 600，实际 ${sum}`)
})

test('normalizeOutline：章太少直接报错，不悄悄写残稿', () => {
  assert.throws(() => normalizeOutline({ chapters: [{ title: 'a', beats: ['x'] }] }), /至少要 6 章/)
})

test('normalizeOutline：空 beats 的章被丢掉', () => {
  const plan = normalizeOutline({ chapters: Array.from({ length: 8 }, (_, i) => ({ title: `第${i}章`, beats: i === 0 ? [] : ['a'] })) }, { minutes: 18 })
  assert.equal(plan.chapters.length, 7)
})

test('packChapterSegments：按句子打包，每段不超过预算', () => {
  const text = Array.from({ length: 12 }, () => '这一句是三十个汉字左右的完整陈述用来撑满预算。').join('')
  const chunks = packChapterSegments(text, 60)
  assert.ok(chunks.length > 1, '十二句应被拆成多段')
  const budget = chapterChars(60) * 1.05
  for (const chunk of chunks) assert.ok(chunk.length <= budget + 40, `段太长：${chunk.length}`)
})

test('packChapterSegments：没有句号时整段返回', () => {
  assert.deepEqual(packChapterSegments('没有标点的一整段', 90), ['没有标点的一整段'])
})

test('packChapterSegments：英文按词数预算打包，句子间保留空格', () => {
  const sentence = 'The river carried coal to the new factories every single morning.'
  const text = Array.from({ length: 30 }, () => sentence).join(' ')
  const chunks = packChapterSegments(text, 90, 'en')
  const budget = chapterChars(90, 'en') * 1.05
  for (const chunk of chunks) {
    const words = chunk.trim().split(/\s+/).filter(Boolean).length
    assert.ok(words <= budget + 2, `英文段超预算：${words} 词 > ${budget}`)
  }
  assert.equal(chunks.join(' ').replace(/\s+/g, ' ').trim(), text)
})

test('英文短视频 prompt 按 segmentSeconds 换算词数，不再写死 90–130 词', () => {
  const prompt = userPrompt({
    topic: 'Rome', segmentCount: 15, perSegmentChars: 84, segmentSeconds: 20,
    style: 'cinematic', tone: 'storyteller', language: 'en',
  })
  assert.match(prompt, /37 to 67 words/)
  assert.match(prompt, /about 20 seconds spoken/)
  assert.doesNotMatch(prompt, /90 to 130 words/)
})

test('长章 prompt 给出与字数预算匹配的句数区间，英文用「词」', () => {
  const zh = buildChapterBatchPrompt({
    chapters: [{ title: '日常', seconds: 150, beats: ['a'] }], topic: '唐朝', language: 'zh',
  })
  assert.match(zh, /约 630 字/)
  assert.match(zh, /约 21–35 句/)

  const en = buildChapterBatchPrompt({
    chapters: [{ title: 'Daily', seconds: 90, beats: ['a'] }], topic: 'Rome', language: 'en',
  })
  assert.match(en, /约 234 词/)
  assert.doesNotMatch(en, /234 字/)
})

test('writeLongScript：大纲 → 分章扩写 → 段，段落带章节与画面', async () => {
  const ctx = fakeCtx([outlineJson, chapterJson])
  const result = await writeLongScript(ctx, {
    topic: '日本史',
    settings: { targetMinutes: 18 },
    language: 'zh',
  })
  assert.equal(result.outline.chapters.length, 10)
  assert.ok(result.segments.length >= 4)
  assert.ok(result.segments.every(row => row.text && row.id && Number.isInteger(row.idx)))
  assert.ok(result.segments[0].chapter, '每段应记住自己属于哪一章')
  assert.ok(ctx.calls.length >= 2)
  assert.ok(ctx.calls.every(call => call.reasoningEffort === 'high'), '长文写稿应统一使用质量优先的推理档')
})

test('buildOutlinePrompt：时长、章数、材料都进 prompt', () => {
  const text = buildOutlinePrompt({ topic: '罗马', minutes: 18, chapterCount: 11, rawText: '材料正文' })
  assert.match(text, /18 分钟/)
  assert.match(text, /11 章/)
  assert.match(text, /材料正文/)
})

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

test('expandOutline：冷开场先写，段落标冷开场标题并排在正片前', async () => {
  const coldJson = JSON.stringify({
    chapters: [{ idx: 0, text: '先说一个反常识的结论。再给一个具体数字。', image: '一个人站在城墙下' }],
  })
  const ctx = fakeCtx([coldJson, chapterJson])
  const outline = normalizeOutline({
    title: '日本史',
    coldOpen: { title: '开场', seconds: 25, beats: ['反常识结论', '具体数字'] },
    chapters: Array.from({ length: 10 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 90, beats: ['事实一', '事实二'] })),
  }, { minutes: 18 })
  const result = await expandOutline(ctx, outline, { topic: '日本史', language: 'zh' })
  assert.equal(result.outline.coldOpen.title, '开场')
  assert.equal(result.segments[0].chapter, '开场')
  assert.match(result.segments[0].text, /反常识/)
  assert.ok(result.segments.slice(1).every(row => row.chapter !== '开场'), '冷开场只应出现在最前面')
})

test('writeColdOpenSegment：已有冷开场 beats 时只写旁白，不碰正片', async () => {
  const ctx = fakeCtx([JSON.stringify({
    chapters: [{ idx: 0, text: '2021 年 4 月，一张 182.28 亿元的罚单落下。二十二年后，再看那张罚单。', image: '一张罚单压在桌上' }],
  })])
  const outline = normalizeOutline({
    title: '阿里巴巴',
    coldOpen: { title: '罚单', seconds: 25, beats: ['2021 年 4 月罚单 182.28 亿元', '这是当时中国反垄断最大罚单'] },
    chapters: Array.from({ length: 8 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 90, beats: ['事实一'] })),
  }, { minutes: 12 })
  const result = await writeColdOpenSegment(ctx, outline, { topic: '阿里巴巴', language: 'zh' })
  assert.equal(result.chapter.title, '罚单')
  assert.match(result.text, /182\.28/)
  assert.equal(result.outline.coldOpen.title, '罚单')
  assert.equal(ctx.calls.length, 1, '已有 beats 时不该再生成大纲')
  const prompt = ctx.requests[0].messages[0].content[0].text
  assert.match(prompt, /182\.28/)
})

test('writeColdOpenSegment：大纲缺冷开场时先补 beats，再写旁白', async () => {
  const repair = JSON.stringify({ coldOpen: { title: '罚单', seconds: 25, beats: ['182.28 亿元罚单', '十八个人在公寓'] } })
  const narration = JSON.stringify({ chapters: [{ idx: 0, text: '先说那张 182.28 亿元的罚单。', image: '' }] })
  const ctx = fakeCtx([repair, narration])
  const outline = normalizeOutline({
    title: '阿里巴巴',
    chapters: Array.from({ length: 8 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 90, beats: ['事实一'] })),
  }, { minutes: 12 })
  const result = await writeColdOpenSegment(ctx, outline, { topic: '阿里巴巴', language: 'zh' })
  assert.ok(result.outline.coldOpen, '补出来的 coldOpen 要写回大纲')
  assert.match(result.text, /182\.28/)
  assert.equal(ctx.calls.length, 2)
})

test('writeColdOpenSegment：模型返回空正文时报错，不静默插一段空旁白', async () => {
  const ctx = fakeCtx([JSON.stringify({ chapters: [] })])
  const outline = normalizeOutline({
    title: '阿里巴巴',
    coldOpen: { title: '罚单', seconds: 25, beats: ['182.28 亿元罚单'] },
    chapters: Array.from({ length: 8 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 90, beats: ['事实一'] })),
  }, { minutes: 12 })
  await assert.rejects(() => writeColdOpenSegment(ctx, outline, { topic: '阿里巴巴', language: 'zh' }), /冷开场没写出来/)
})

test('buildOutlineSystem：可以按结构切换', () => {
  assert.match(buildOutlineSystem('zh', 'entireHistory'), /通史|时间线|10–13 章/)
  assert.match(buildOutlineSystem('zh', 'ordeal'), /第二人称/)
})

// 一章 420 字左右，packChapterSegments 会拆成两段，整体不触发「只落出几段」的兜底
const longChapterText = '这一章讲的是具体的器物和年份。'.repeat(28)

function threeChapterOutline() {
  return {
    title: '测试',
    chapters: [1, 2, 3].map(i => ({ title: `第 ${i} 章`, seconds: 90, beats: ['事实一', '事实二'] })),
  }
}

test('expandOutline：章节明显短于预算时补写一次，不把半章当完整稿', async () => {
  const short = JSON.stringify({ chapters: [0, 1, 2].map(idx => ({ idx, text: '只有一句话。', image: '' })) })
  const long = JSON.stringify({ chapters: [0, 1, 2].map(idx => ({ idx, text: longChapterText, image: '' })) })
  const ctx = fakeCtx([short, long])
  const outline = {
    title: '测试',
    chapters: [1, 2, 3].map(i => ({ title: `第 ${i} 章`, seconds: 90, beats: ['事实一', '事实二'] })),
  }
  const result = await expandOutline(ctx, outline, { topic: '测试', language: 'zh', lengthGate: true })
  assert.equal(ctx.calls.length, 2, '短章应补问一次')
  assert.ok(result.segments[0].text.length > 300, '最终应使用补写后的长稿')
  const retryPrompt = ctx.requests[1].messages[0].content[0].text
  assert.match(retryPrompt, /第 1 章/)
  assert.match(retryPrompt, /补写|扩写/)
})

test('expandOutline：模型漏写章节时补问一次，不静默丢章', async () => {
  const partial = JSON.stringify({
    chapters: [
      { idx: 0, text: longChapterText, image: '' },
      { idx: 2, text: longChapterText, image: '' },
    ],
  })
  const refill = JSON.stringify({ chapters: [{ idx: 0, text: longChapterText, image: '' }] })
  const ctx = fakeCtx([partial, refill])
  const result = await expandOutline(ctx, threeChapterOutline(), { topic: '测试', language: 'zh' })
  assert.equal(ctx.calls.length, 2, '缺章应补问一次')
  const retryText = ctx.requests[1].messages[0].content[0].text
  assert.match(retryText, /第 2 章/, '补问应只带缺的那一章')
  assert.doesNotMatch(retryText, /第 3 章/)
  assert.deepEqual(
    [...new Set(result.segments.map(row => row.chapter))],
    ['第 1 章', '第 2 章', '第 3 章'],
  )
})

test('expandOutline：补问后仍缺章就报错并列出章名，不静默出残稿', async () => {
  const partial = JSON.stringify({
    chapters: [{ idx: 0, text: longChapterText, image: '' }],
  })
  // 补问返回的 idx 0 映射回原批次的第 2 章，第 3 章仍然缺
  const refill = JSON.stringify({ chapters: [{ idx: 0, text: longChapterText, image: '' }] })
  const ctx = fakeCtx([partial, refill])
  await assert.rejects(
    expandOutline(ctx, threeChapterOutline(), { topic: '测试', language: 'zh' }),
    /扩写缺章：第 3 章/,
  )
})
