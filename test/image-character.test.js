import test from 'node:test'
import assert from 'node:assert/strict'
import { attachCharacter } from '../src/images.js'

test('attachCharacter：角色锁插在风格段之后', () => {
  const prompt = 'flat 2D explainer cartoon\n\nSubject: a village'
  const out = attachCharacter(prompt, '白色圆头小人，黑色豆眼，无嘴')
  const parts = out.split('\n\n')
  assert.equal(parts[0], 'flat 2D explainer cartoon')
  assert.match(parts[1], /^Character lock/)
  assert.match(parts[1], /白色圆头小人/)
  assert.equal(parts[2], 'Subject: a village')
})

test('attachCharacter：没有角色设定时原样返回', () => {
  assert.equal(attachCharacter('a\n\nb', ''), 'a\n\nb')
  assert.equal(attachCharacter('a\n\nb', '   '), 'a\n\nb')
})

test('attachCharacter：单段提示词也能追加', () => {
  const out = attachCharacter('only one block', '角色')
  assert.match(out, /^only one block\n\nCharacter lock/)
})

test('attachAppearance：外观锁追加在最终 prompt 末尾，结构化提示词也带', async () => {
  const { attachAppearance, attachCharacterTail } = await import('../src/images.js')
  const structured = 'Frame: 全景\nSubject: 经警\nEnvironment: 仓库\nForeground: 雪\nLight: 防爆灯'
  const out = attachAppearance(structured, '中国人，东亚面孔，黑发，单眼皮')
  assert.match(out, /Appearance lock/)
  assert.match(out, /中国人，东亚面孔/)
  assert.ok(out.startsWith(structured))
  assert.equal(attachAppearance(structured, '  '), structured)
  const tail = attachCharacterTail(structured, '经警穿橄榄绿棉大衣')
  assert.match(tail, /Character lock: 经警穿橄榄绿棉大衣/)
})

test('buildSentenceShotSystem：外观锁写进分镜 system prompt', async () => {
  const { buildSentenceShotSystem } = await import('../src/shots.js')
  const text = buildSentenceShotSystem({ appearance: '所有人物为中国人，禁止欧美面孔' })
  assert.match(text, /外观锁/)
  assert.match(text, /禁止欧美面孔/)
  assert.match(text, /每条 subject/)
})
