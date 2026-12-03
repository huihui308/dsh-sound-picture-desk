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

test('逐句提示词是自包含的生图指令，不是旁白扩写', () => {
  const text = SENTENCE_SHOT_SYSTEM
  assert.match(text, /生图模型没有记忆/)
  assert.match(text, /每条提示词都必须自包含/)
  assert.match(text, /只写这一句对应的一个定格瞬间/)
  assert.match(text, /不要写连续动作/)
})

test('每条提示词必须给全 frame/subject/environment/foreground/light', () => {
  const text = SENTENCE_SHOT_SYSTEM
  for (const label of ['frame', 'subject', 'environment', 'foreground', 'light']) {
    assert.match(text, new RegExp(`${label}：`))
  }
  assert.match(text, /景别（全景\/中景\/近景\/特写）\+ 机位高低 \+ 主体占画面多少/)
  assert.match(text, /"frame":"景别\+机位\+主体占比"/)
})

test('人物每出现一次就要写一次外貌速写，每人 40–60 字', () => {
  assert.match(SENTENCE_SHOT_SYSTEM, /人物每出现一次就要写一次外貌/)
  assert.match(SENTENCE_SHOT_SYSTEM, /每人 40–60 字/)
  assert.match(SENTENCE_SHOT_SYSTEM, /不要照抄整段设定/)
  // 以前的 25–60 字总长上限会让复杂句子被迫丢掉动作或环境
  assert.doesNotMatch(SENTENCE_SHOT_SYSTEM, /25–60/)
})

test('动作要写成动作峰值的可见几何，小物件动作要靠近景/特写', () => {
  assert.match(SENTENCE_SHOT_SYSTEM, /动作峰值/)
  assert.match(SENTENCE_SHOT_SYSTEM, /五指张开/)
  assert.match(SENTENCE_SHOT_SYSTEM, /笔尖与竹简之间留出/)
  assert.match(SENTENCE_SHOT_SYSTEM, /小物件动作/)
  assert.match(SENTENCE_SHOT_SYSTEM, /不要写「抬头直视前方」/)
})

test('点名的人物与地点要沿用原名，才能锁住形象', () => {
  assert.match(SENTENCE_SHOT_SYSTEM, /沿用原名/)
  assert.match(SENTENCE_SHOT_SYSTEM, /班超、鄯善王、洛阳/)
})

test('有角色锁时只在主角在场时锁形象，不在场不要硬塞', () => {
  const text = buildSentenceShotSystem({ horizontal: true, character: '白色圆头小人，黑色豆眼' })
  assert.match(text, /主角在场时保持一致/)
  assert.match(text, /不在场时不要硬塞/)
  assert.match(text, /白色圆头小人/)
  assert.match(text, /不要给主角换装/)
})

test('角色锁留空不追加段落', () => {
  assert.equal(buildSentenceShotSystem({ character: '   ' }), SENTENCE_SHOT_SYSTEM)
})

test('定稿人物带进分镜系统提示：要求压缩速写并保持每句一致', () => {
  const text = buildSentenceShotSystem({
    horizontal: true,
    anchors: [
      { name: '班超', kind: 'person', desc: '四十岁上下的中原男子，靛青长袍，腰佩环首刀', approved: 'anchors/ban.png' },
      { name: '窦固', kind: 'person', desc: '五十岁上下的将领，黑色鱼鳞札甲', approved: '' },
      { name: '洛阳', kind: 'scene', desc: '中原都城，夯土城墙', approved: 'anchors/luoyang.png' },
    ],
  })
  assert.match(text, /本片固定形象/)
  assert.match(text, /班超：四十岁上下的中原男子/)
  assert.match(text, /洛阳：中原都城/)
  assert.match(text, /压缩成 40–60 字写进对应字段/)
  assert.match(text, /人物写 subject，地点写 environment/)
  assert.match(text, /同一个人的写法每句保持一致/)
  // 没有定稿的参考不能进提示词
  assert.doesNotMatch(text, /窦固/)
})

test('没有定稿的参考不进固定形象清单', () => {
  const text = buildSentenceShotSystem({ anchors: [{ name: '班超', desc: 'x' }] })
  assert.doesNotMatch(text, /- 班超：x/)
})
