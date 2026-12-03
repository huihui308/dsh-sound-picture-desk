import test from 'node:test'
import assert from 'node:assert/strict'
import { SENTENCE_SHOT_SYSTEM, buildSentenceShotSystem } from '../src/shots.js'

const ILLUSTRATION_STYLES = ['flatStory', 'flatExplain', 'whiteboard', 'gongbi', 'comic', 'ink']

test('不传风格时仍与原文逐字一致', () => {
  assert.equal(buildSentenceShotSystem(), SENTENCE_SHOT_SYSTEM)
  assert.equal(buildSentenceShotSystem({ style: 'cinematic' }), SENTENCE_SHOT_SYSTEM)
  assert.equal(buildSentenceShotSystem({ style: 'dark' }), SENTENCE_SHOT_SYSTEM)
})

test('插画/白板/国画不再要求镜头毫米数、明暗比和皮肤毛孔', () => {
  for (const style of ILLUSTRATION_STYLES) {
    const text = buildSentenceShotSystem({ style })
    assert.doesNotMatch(text, /24–35mm|50mm|85mm|100mm 微距/, style)
    assert.doesNotMatch(text, /色温 \+ 明暗比/, style)
    assert.doesNotMatch(text, /再写点名或主要人物每出现一次就要写一次外貌（年龄体态/, style)
    assert.match(text, /不要写镜头毫米数、景深/, style)
    assert.match(text, /平光\/柔和侧光/, style)
    assert.match(text, /每人 15–30 字/, style)
    assert.match(text, /整条控制在 180 字内，人物最多 2 个、道具最多 3 件/, style)
    assert.match(text, /不写衣料纹理、褶皱、刺绣、金属反光/, style)
    assert.match(text, /11\. 这是插画提示词，不是照片/, style)
    // 写实风格才需要的那条「主光类型…明暗比」必须被换掉
    assert.doesNotMatch(text, /主光类型（窗光\/火光\/月光\/阴天）/, style)
  }
})

test('扁平解说写几何形和纯色块，不写写实皮肤与光影', () => {
  const text = buildSentenceShotSystem({ style: 'flatExplain' })
  assert.match(text, /扁平 2D 解说插画/)
  assert.match(text, /人物用简单几何形和纯色块/)
})

test('白板手绘写圆头火柴人、纯线身体，不填色也不加写实五官', () => {
  const text = buildSentenceShotSystem({ style: 'whiteboard' })
  assert.match(text, /白板手绘/)
  assert.match(text, /圆头火柴人/)
  assert.match(text, /细线身体不填色/)
  assert.match(text, /不要给身体填色/)
  assert.match(text, /旁白没写到服装就不要加衣服/)
})

test('工笔/连环画/水墨用线描或墨色，不退回写实光', () => {
  assert.match(buildSentenceShotSystem({ style: 'gongbi' }), /线描轮廓 \+ 矿物色平涂/)
  assert.match(buildSentenceShotSystem({ style: 'comic' }), /墨线轮廓 \+ 平涂/)
  assert.match(buildSentenceShotSystem({ style: 'ink' }), /墨色浓淡与留白/)
})

test('风格与角色锁、定稿形象可以同时生效', () => {
  const text = buildSentenceShotSystem({
    style: 'whiteboard',
    aspect: 'wide 16:9 cinematic framing',
    character: '白色圆头小人，黑色豆眼，细线身体',
    anchors: [{ name: '班超', desc: '白色圆头小人，黑色豆眼，细线身体', approved: 'anchors/ban.png' }],
  })
  assert.match(text, /横屏 16:9 构图/)
  assert.match(text, /主角在场时保持一致/)
  assert.match(text, /白色圆头小人/)
  assert.match(text, /圆头火柴人/)
  assert.match(text, /班超：白色圆头小人/)
  assert.match(text, /压缩成 15–30 字写进对应字段/)
  assert.match(text, /人物只留可画的轮廓/)
})

test('定稿设定只注入压缩后的短卡，不把整段设定塞进系统提示', () => {
  const longDesc = '四十岁上下的中原男子，靛青长袍，腰佩环首刀，头戴黑色小冠，脚穿麻鞋，腰间系一条革带，'
    + '这一段是设定里的细节不应该整段进入分镜提示词'.repeat(4)
  const text = buildSentenceShotSystem({
    anchors: [{ name: '班超', desc: longDesc, approved: 'anchors/ban.png' }],
  })
  assert.match(text, /班超：四十岁上下的中原男子/)
  assert.doesNotMatch(text, /这一段是设定里的细节/)
})
