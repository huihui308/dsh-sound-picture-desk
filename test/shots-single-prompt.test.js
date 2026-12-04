import test from 'node:test'
import assert from 'node:assert/strict'
import { buildSingleSentencePrompt } from '../src/shots.js'

test('单句重写：带上整段、本句序号、前后句和上一镜', () => {
  const text = '第一句。第二句。第三句。'
  const prompt = buildSingleSentencePrompt({
    text,
    sentence: '第二句。',
    index: 1,
    total: 3,
    prevText: '第一句。',
    nextText: '第三句。',
    prevPrompt: 'Frame: 全景\nSubject: 一个人走进门',
  })
  assert.match(prompt, /第 2 句（共 3 句）/)
  assert.match(prompt, /段落完整旁白：第一句。第二句。第三句。/)
  assert.match(prompt, /本句：\[0\] 第二句。/)
  assert.match(prompt, /上一句旁白：第一句。/)
  assert.match(prompt, /下一句旁白：第三句。/)
  assert.match(prompt, /上一句已经用过的画面/)
  assert.match(prompt, /Frame: 全景/)
  assert.match(prompt, /只输出这一句/)
  assert.match(prompt, /"segments":\[\{"idx":0,"prompts":/)
})

test('单句重写：没有前后句时不产生空行和假上下文', () => {
  const prompt = buildSingleSentencePrompt({ text: '只有一句。', sentence: '只有一句。' })
  assert.match(prompt, /第 1 句（共 1 句）/)
  assert.doesNotMatch(prompt, /上一句旁白/)
  assert.doesNotMatch(prompt, /下一句旁白/)
  assert.doesNotMatch(prompt, /上一句已经用过的画面/)
})

test('单句重写：上一镜提示词最多带 500 字，别把整段再塞回去', () => {
  const prompt = buildSingleSentencePrompt({
    text: '一。二。',
    sentence: '二。',
    index: 1,
    total: 2,
    prevPrompt: '甲'.repeat(900),
  })
  const carry = prompt.split('上一句已经用过的画面（不要重复构图，人物造型保持一致）：')[1] ?? ''
  assert.equal(carry.split('\n\n')[0].trim().length, 500)
})
