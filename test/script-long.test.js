import test from 'node:test'
import assert from 'node:assert/strict'
import { buildOutlinePrompt, buildOutlineSystem, chapterChars, expandOutline, generateOutline, normalizeOutline, packChapterSegments, writeLongScript } from '../src/script.js'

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

test('buildOutlineSystem：可以按结构切换', () => {
  assert.match(buildOutlineSystem('zh', 'entireHistory'), /通史|时间线|10–13 章/)
  assert.match(buildOutlineSystem('zh', 'ordeal'), /第二人称/)
})
