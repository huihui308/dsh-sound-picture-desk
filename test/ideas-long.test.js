import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildLongIdeaPrompt, buildSeriesPrompt, normalizeLongIdeaCandidates,
  normalizeSeriesCandidate, LONG_IDEA_SYSTEM, SERIES_SYSTEM,
} from '../src/ideas.js'

test('长解说选题系统提示：写清时长、章数、结构与标题骨架', () => {
  assert.match(LONG_IDEA_SYSTEM, /12–22 分钟/)
  assert.match(LONG_IDEA_SYSTEM, /6–13 章/)
  assert.match(LONG_IDEA_SYSTEM, /整个 X 的历史/)
  assert.match(LONG_IDEA_SYSTEM, /povLadder/)
  assert.match(LONG_IDEA_SYSTEM, /thumbnail/)
})

test('buildLongIdeaPrompt：范围、已有选题、条数都进 prompt', () => {
  const text = buildLongIdeaPrompt({ region: '日本', era: '战国', taken: ['甲', '乙'], count: 2 })
  assert.match(text, /日本 · 战国/)
  assert.match(text, /1\. 甲/)
  assert.match(text, /2\. 乙/)
  assert.match(text, /给 2 条/)
  assert.match(text, /12–22 分钟/)
})

test('buildLongIdeaPrompt：空池子有占位，地域是硬约束', () => {
  const text = buildLongIdeaPrompt({ region: '英国', count: 3 })
  assert.match(text, /池子还是空的/)
  assert.match(text, /地域是硬约束/)
})

test('buildLongIdeaPrompt：结构与对标作品都进 prompt', () => {
  const text = buildLongIdeaPrompt({
    region: '日本', structure: 'povLadder', references: ['Your Life as Every Pilot Rank'],
    count: 2,
  })
  assert.match(text, /优先用「POV 阶梯」/)
  assert.match(text, /Your Life as Every Pilot Rank/)
  assert.match(text, /不要照搬内容/)
})

test('normalizeLongIdeaCandidates：夹分钟数、限制章节、丢掉没骨架的候选', () => {
  const out = normalizeLongIdeaCandidates({
    ideas: [
      { title: ' 整个日本史 ', hook: '反常识', minutes: 99, thumbnail: ' 1600 ', chapters: ['a', 'b', 'c', 'd'] },
      { title: '只有两章', chapters: ['a', 'b'] },
      { title: '', chapters: ['a', 'b', 'c'] },
      { title: '太少章', chapters: ['a', 'b'] },
    ],
  }, 5)
  assert.equal(out.length, 1)
  assert.equal(out[0].title, '整个日本史')
  assert.equal(out[0].minutes, 22)
  assert.equal(out[0].thumbnail, '1600')
  assert.equal(out[0].chapters.length, 4)
  assert.equal(out[0].structure, 'entireHistory')
  assert.equal(out[0].format, 'long')
})

test('normalizeLongIdeaCandidates：structure 白名单，非法落回 entireHistory', () => {
  const out = normalizeLongIdeaCandidates({
    ideas: [
      { title: 'A', chapters: ['a', 'b', 'c'], structure: 'povLadder' },
      { title: 'B', chapters: ['a', 'b', 'c'], structure: 'nope' },
    ],
  }, 5)
  assert.equal(out[0].structure, 'povLadder')
  assert.equal(out[1].structure, 'entireHistory')
})

test('normalizeLongIdeaCandidates：字段超长被截断', () => {
  const out = normalizeLongIdeaCandidates({ ideas: [{ title: 'x'.repeat(300), hook: 'y'.repeat(400), chapters: ['a', 'b', 'c'] }] })
  assert.equal(out[0].title.length, 120)
  assert.equal(out[0].angle.length, 300)
})

test('normalizeLongIdeaCandidates：结构不对给空数组，不抛', () => {
  assert.deepEqual(normalizeLongIdeaCandidates(null), [])
  assert.deepEqual(normalizeLongIdeaCandidates({ ideas: 'nope' }), [])
})

test('buildLongIdeaPrompt：英文模式要求全英文输出', () => {
  const text = buildLongIdeaPrompt({ region: '日本', count: 2, language: 'en' })
  assert.match(text, /全部用英文写/)
})

test('SERIES_SYSTEM：格式/意象/分集', () => {
  assert.match(SERIES_SYSTEM, /8–10/)
  assert.match(SERIES_SYSTEM, /structure/)
})

test('buildSeriesPrompt：结构、对标、英文都进 prompt', () => {
  const text = buildSeriesPrompt({
    region: '日本', structure: 'povLadder', references: ['Your Life as Every Pilot Rank'], language: 'en',
  })
  assert.match(text, /POV 阶梯/)
  assert.match(text, /Your Life as Every Pilot Rank/)
  assert.match(text, /全部用英文写/)
})

test('normalizeSeriesCandidate：清洗分集、结构白名单、空系列', () => {
  const series = normalizeSeriesCandidate({ series: {
    name: ' Every Rank ', format: ' POV ', motif: ' vending machine ',
    episodes: [
      { title: 'Pilot', hook: 'h', minutes: 99, structure: 'povLadder' },
      { title: '', hook: 'x', minutes: 18, structure: 'nope' },
      { title: 'Trucker', hook: 'h2', minutes: 18, structure: 'nope' },
    ],
  } })
  assert.equal(series.name, 'Every Rank')
  assert.equal(series.format, 'POV')
  assert.equal(series.motif, 'vending machine')
  assert.equal(series.episodes.length, 2)
  assert.equal(series.episodes[0].minutes, 22)
  assert.equal(series.episodes[1].structure, 'entireHistory')
  assert.equal(normalizeSeriesCandidate({}), null)
})
