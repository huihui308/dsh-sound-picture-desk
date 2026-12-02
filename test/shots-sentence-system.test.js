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

test('逐句提示词要求足够长且元素写全，避免画面漂成通用场景', () => {
  const text = SENTENCE_SHOT_SYSTEM
  assert.match(text, /60–110 个汉字/)
  assert.match(text, /主体是谁、几个人、正在做什么/)
  assert.match(text, /前景遮挡或两三件关键陈设/)
  assert.match(text, /光源方向与色温/)
  // 以前的 25–60 字上限会让复杂句子被迫丢掉动作或环境
  assert.doesNotMatch(text, /25–60/)
})

test('点名的人物与地点要沿用原名，才能锁住形象', () => {
  assert.match(SENTENCE_SHOT_SYSTEM, /沿用原名/)
  assert.match(SENTENCE_SHOT_SYSTEM, /班超、鄯善王、洛阳/)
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
