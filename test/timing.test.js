import test from 'node:test'
import assert from 'node:assert/strict'
import { distributeByChars, planCuts, speechWeight } from '../src/timing.js'

const sentences = ['第一句话说完了。', '第二句话比较长，中间还有逗号。', '第三句话。']

test('有静音时句界落在停顿里，且严格递增', () => {
  const cuts = planCuts({
    sentences,
    audioSecs: 9,
    pauses: [
      { start: 0, end: 0.2 },
      { start: 2.5, end: 3.1 },
      { start: 6.0, end: 6.6 },
      { start: 8.9, end: 9 },
    ],
  })
  assert.equal(cuts.length, sentences.length + 1)
  assert.equal(cuts[0], 0)
  assert.ok(Math.abs(cuts.at(-1) - 9) < 1e-9)
  assert.ok(cuts[1] >= 2.4 && cuts[1] <= 3.2, '第一句句界应在 2.5–3.1 的停顿里：' + cuts[1])
  assert.ok(cuts[2] >= 5.9 && cuts[2] <= 6.7, '第二句句界应在 6.0–6.6 的停顿里：' + cuts[2])
  for (let i = 1; i < cuts.length; i += 1) assert.ok(cuts[i] > cuts[i - 1])
})

test('没有静音或句子太多时按字数比例兜底', () => {
  const cuts = planCuts({ sentences, audioSecs: 9, pauses: [] })
  assert.deepEqual(cuts, distributeByChars(sentences, 9))
  assert.equal(cuts.length, sentences.length + 1)
  assert.ok(Math.abs(cuts.at(-1) - 9) < 1e-9)
  // 长句分到的时间比短句多
  assert.ok(cuts[2] - cuts[1] > cuts[1] - cuts[0])
})

test('单句/空句不报错', () => {
  assert.deepEqual(planCuts({ sentences: ['只有一句。'], audioSecs: 4 }), [0, 4])
  assert.deepEqual(planCuts({ sentences: [], audioSecs: 0 }), [0, 0.5])
})

test('speechWeight 英文按 0.6 算、标点不算', () => {
  assert.equal(speechWeight('你好，世界。'), 4)
  assert.ok(Math.abs(speechWeight('abcd') - 2.4) < 1e-9)
  assert.equal(speechWeight('？？？'), 1)
})
