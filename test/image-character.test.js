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
