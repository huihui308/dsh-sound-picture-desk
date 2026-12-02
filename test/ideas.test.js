import test from 'node:test'
import assert from 'node:assert/strict'
import { buildIdeaPrompt, normalizeIdeaCandidates, normalizeNewIdea, HOOK_HINTS } from '../src/ideas.js'

test('normalizeNewIdea：有标题就返回干净条目，字段齐全', () => {
  const out = normalizeNewIdea({ title: ' 杯酒释兵权 ', region: '中国', era: '宋', field: '政治', hook: '反常/因果', source: '《宋史》' })
  assert.equal(out.error, undefined)
  assert.equal(out.idea.title, '杯酒释兵权')
  assert.equal(out.idea.region, '中国')
  assert.equal(out.idea.hook, '反常/因果')
  assert.equal(out.idea.source, '《宋史》')
})

test('normalizeNewIdea：没标题返回 error，不返回半成品', () => {
  assert.deepEqual(normalizeNewIdea({ title: '   ' }), { error: '先写个标题' })
  assert.deepEqual(normalizeNewIdea({}), { error: '先写个标题' })
  assert.deepEqual(normalizeNewIdea(null), { error: '先写个标题' })
})

test('buildIdeaPrompt：把格子、钩子、已有标题都写进去', () => {
  const text = buildIdeaPrompt({ era: '隋唐', field: '科技', hook: '反常', taken: ['甲', '乙'] })
  assert.match(text, /隋唐 · 科技/)
  assert.match(text, /钩子方向：反常/)
  assert.ok(text.includes(HOOK_HINTS['反常']), '应该带上钩子的说明文字')
  assert.match(text, /1\. 甲/)
  assert.match(text, /2\. 乙/)
})

test('buildIdeaPrompt：多钩子时要求每种角度都有', () => {
  const text = buildIdeaPrompt({ region: '日本', hooks: ['反常', '因果'] })
  assert.match(text, /反常（/)
  assert.match(text, /因果（/)
  assert.match(text, /平均分/)
})

test('buildIdeaPrompt：老调用传单个 hook 字符串也能拆', () => {
  const text = buildIdeaPrompt({ region: '日本', hook: '数字/对照' })
  assert.match(text, /数字（/)
  assert.match(text, /对照（/)
})

test('buildIdeaPrompt：条数写进 prompt', () => {
  assert.match(buildIdeaPrompt({ region: '日本', count: 8 }), /给 8 条/)
  assert.match(buildIdeaPrompt({ region: '日本' }), /给 5 条/)
})

test('buildIdeaPrompt：英文模式要求英文输出', () => {
  const text = buildIdeaPrompt({ region: '日本', count: 2, language: 'en' })
  assert.match(text, /全部用英文写/)
})

test('buildIdeaPrompt：空池子给明确占位，不留空行', () => {
  const text = buildIdeaPrompt({ era: '', field: '', hook: '' })
  assert.match(text, /不限地域 \/ 时代 \/ 领域/)
  assert.match(text, /池子还是空的/)
  assert.match(text, /钩子方向：不限/)
})

test('normalizeIdeaCandidates：滤掉空标题、截断超长、限制条数', () => {
  const out = normalizeIdeaCandidates({
    ideas: [
      { title: '  有一条  ', angle: '角度', source: '《旧唐书》' },
      { title: '   ', angle: '没有标题' },
      { title: 'x'.repeat(200), angle: 'y'.repeat(400) },
    ],
  }, 2)
  assert.equal(out.length, 2)
  assert.equal(out[0].title, '有一条')
  assert.equal(out[0].source, '《旧唐书》')
  assert.equal(out[1].title.length, 120)
  assert.equal(out[1].angle.length, 300)
})

test('normalizeIdeaCandidates：结构不对时给空数组，不抛', () => {
  assert.deepEqual(normalizeIdeaCandidates(null), [])
  assert.deepEqual(normalizeIdeaCandidates({ ideas: 'nope' }), [])
  assert.deepEqual(normalizeIdeaCandidates({}), [])
})
