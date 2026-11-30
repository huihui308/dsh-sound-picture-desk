import test from 'node:test'
import assert from 'node:assert/strict'
import { SENTENCE_SHOT_SYSTEM, buildSentenceShotSystem } from '../src/shots.js'

test('默认仍是竖屏提示，原文不动', () => {
  assert.equal(buildSentenceShotSystem(), SENTENCE_SHOT_SYSTEM)
})

test('横屏时换掉竖屏构图那条，保留一句一镜的硬规则', () => {
  const text = buildSentenceShotSystem({ horizontal: true })
  assert.match(text, /横屏 16:9 构图/)
  assert.doesNotMatch(text, /画面下部留给字幕/)
  assert.match(text, /数量必须和这一段的句子数完全一致/)
})

test('有角色锁时要求每一句同一个主角，且不许换装', () => {
  const text = buildSentenceShotSystem({ horizontal: true, character: '白色圆头小人，黑色豆眼' })
  assert.match(text, /每一句都画同一个主角/)
  assert.match(text, /白色圆头小人/)
  assert.match(text, /不要给主角换装/)
})

test('角色锁留空不追加段落', () => {
  assert.equal(buildSentenceShotSystem({ character: '   ' }), SENTENCE_SHOT_SYSTEM)
})
