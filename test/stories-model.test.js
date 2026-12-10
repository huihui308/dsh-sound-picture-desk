// 故事层模型：题面键、派生继承、故事记录归一化。
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizePlatform, normalizeStoryRow, rootItemOf, storyKeyOf,
  topicDisplayTitle, topicKeyOf, variantStateOf,
} from '../src/stories.js'

test('topicKeyOf：去掉（上）/（下）和副标题，上下集与长版落到同一个键', () => {
  const up = { topic: '十一号尸体（上）：烧掉脸，为什么漏了左臂文身' }
  const down = { topic: '十一号尸体（下）：认出死者后，怎么撬开三个活人' }
  const long = { topic: '十一号尸体：1995鹤岗"1·28"特大持枪抢劫案' }
  assert.equal(topicKeyOf(up), '十一号尸体')
  assert.equal(topicKeyOf(down), '十一号尸体')
  assert.equal(topicKeyOf(long), '十一号尸体')
})

test('topicKeyOf：括号套在副标题里也要去掉', () => {
  const item = { topic: '阿里巴巴：从 18 个人到 182 亿罚单（下）' }
  assert.equal(topicKeyOf(item), '阿里巴巴')
})

test('topicDisplayTitle：展示用题名，不带括号后缀', () => {
  assert.equal(topicDisplayTitle({ topic: '十一号尸体（上）：烧掉脸' }), '十一号尸体')
  assert.equal(topicDisplayTitle({ title: 'Body No. 11: How a Tattoo Cracked It' }), 'Body No. 11')
})

test('rootItemOf：沿派生链找根，自引用和成环都不死循环', () => {
  const byId = new Map([
    ['a', { id: 'a', derivedFrom: 'b' }],
    ['b', { id: 'b', derivedFrom: 'c' }],
    ['c', { id: 'c', derivedFrom: 'b' }],
  ])
  assert.equal(rootItemOf(byId.get('a'), byId).id, 'c')
  const selfLoop = new Map([['x', { id: 'x', derivedFrom: 'x' }]])
  assert.equal(rootItemOf(selfLoop.get('x'), selfLoop).id, 'x')
})

test('storyKeyOf：派生项目跟源项目的题走，中英文题面不同也不裂成两个故事', () => {
  const master = { id: 'm', topic: '十一号尸体：1995鹤岗"1·28"特大持枪抢劫案' }
  const english = { id: 'e', topic: 'Body No. 11: How a Tattoo Cracked It', derivedFrom: 'm' }
  const byId = new Map([['m', master], ['e', english]])
  assert.equal(storyKeyOf(master, byId), '十一号尸体')
  assert.equal(storyKeyOf(english, byId), '十一号尸体')
})

test('storyKeyOf：没有派生链时用自己的题面键', () => {
  const item = { id: 'x', topic: '杯酒释兵权的算计' }
  assert.equal(storyKeyOf(item, new Map()), '杯酒释兵权的算计')
})

test('normalizeStoryRow：补 id、裁字段、过审时间只认字符串', () => {
  const row = normalizeStoryRow({ title: '十一号尸体', groupId: 'gr_1', masterId: 'bk_1', approvedAt: '2026-12-09T00:00:00.000Z' })
  assert.match(row.id, /^st_[0-9a-f]{12}$/)
  assert.equal(row.groupId, 'gr_1')
  assert.equal(row.masterId, 'bk_1')
  assert.equal(row.approvedAt, '2026-12-09T00:00:00.000Z')

  const blank = normalizeStoryRow({ title: '   ', groupId: 'x' })
  assert.equal(blank, null)

  const bad = normalizeStoryRow({ title: '题', groupId: '../etc', masterId: 'a/b' })
  assert.equal(bad.groupId, '')
  assert.equal(bad.masterId, '')
})

test('normalizePlatform：未知平台落 other', () => {
  assert.equal(normalizePlatform('bilibili'), 'bilibili')
  assert.equal(normalizePlatform('nope'), 'other')
  assert.equal(normalizePlatform(''), 'other')
})

test('variantStateOf：有成片 > 制作中 > 已出图 > 空闲', () => {
  assert.equal(variantStateOf({ render: { path: 'renders/video.mp4' } }), 'done')
  assert.equal(variantStateOf({ task: { running: true } }), 'running')
  assert.equal(variantStateOf({ stage: 'imaged' }), 'working')
  assert.equal(variantStateOf({ stage: 'idea' }), 'idle')
})
