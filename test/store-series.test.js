import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyState, migrateState, platformOfName, groupNameFromSeries } from '../src/store.js'

test('emptyState 带空 series 数组', () => {
  assert.deepEqual(emptyState().series, [])
})

test('旧 state 迁移补 series，并保留已有归属字段', () => {
  const state = migrateState({
    version: 1,
    settings: {},
    items: [{
      id: 'bk_1',
      title: '第一集',
      topic: '第一集',
      seriesId: 'sr_1',
      episodeNo: 3,
      segments: [],
    }],
    ideas: [],
  })

  assert.deepEqual(state.series, [])
  assert.equal(state.items[0].seriesId, 'sr_1')
  assert.equal(state.items[0].episodeNo, 3)
})

test('系列数组会清洗成稳定结构', () => {
  const state = migrateState({
    version: 1,
    settings: {},
    items: [],
    ideas: [],
    series: [{
      id: 'sr_1',
      name: '机器来了以后',
      brief: '机器出现后，消失的是什么？',
      motif: '手、工具与机器',
      language: 'en',
      format: 'long',
      targetMinutes: 99,
      structure: 'thesis',
      segmentSeconds: 120,
      visualStyle: 'flatExplain',
      width: 1921,
      height: 1079,
    }],
  })

  assert.equal(state.series.length, 1)
  assert.equal(state.series[0].id, 'sr_1')
  assert.equal(state.series[0].language, 'en')
  assert.equal(state.series[0].targetMinutes, 30)
  assert.equal(state.series[0].segmentSeconds, 90)
  assert.equal(state.series[0].width, 1922)
  assert.equal(state.series[0].height, 1080)
})

test('迁移补编号时先保留显式 episodeNo，不把已有第 1 集改号', () => {
  const state = migrateState({
    version: 1,
    settings: {},
    items: [
      { id: 'bk_missing', seriesId: 'sr_1', title: '缺编号', segments: [] },
      { id: 'bk_one', seriesId: 'sr_1', episodeNo: 1, title: '第一集', segments: [] },
    ],
    ideas: [],
    series: [{ id: 'sr_1', name: '测试系列' }],
  })

  assert.equal(state.items.find(item => item.id === 'bk_one').episodeNo, 1)
  assert.equal(state.items.find(item => item.id === 'bk_missing').episodeNo, 2)
})

test('emptyState 带空 groups，旧 state 迁移补 groups', () => {
  assert.deepEqual(emptyState().groups, [])
  const state = migrateState({ version: 1, settings: {}, items: [], ideas: [] })
  assert.deepEqual(state.groups, [])
})

test('系列（题目）清洗：名字必填，非法 id 丢给 newId', () => {
  const state = migrateState({
    version: 1,
    settings: {},
    items: [],
    ideas: [],
    groups: [
      { id: 'gr_1', name: '走到今天', brief: '一个人、一个时代', motif: '一张桌子' },
      { id: 'bad id!', name: '  案发之后  ' },
      { id: 'gr_3', name: '   ' },
    ],
  })
  assert.equal(state.groups.length, 2)
  assert.equal(state.groups[0].id, 'gr_1')
  assert.equal(state.groups[1].name, '案发之后')
  assert.match(state.groups[1].id, /^gr_/)
})

test('通道迁移：platform 从名字猜，groupId 指向不存在的系列就清空', () => {
  const state = migrateState({
    version: 1,
    settings: {},
    items: [],
    ideas: [],
    groups: [{ id: 'gr_1', name: '走到今天' }],
    series: [
      { id: 'sr_1', name: '走到今天｜YouTube', groupId: 'gr_1' },
      { id: 'sr_2', name: '案发之后｜小红书', groupId: 'gr_missing' },
      { id: 'sr_3', name: '没有平台词的一条' },
    ],
  })
  const byId = Object.fromEntries(state.series.map(row => [row.id, row]))
  assert.equal(byId.sr_1.platform, 'youtube')
  assert.equal(byId.sr_1.groupId, 'gr_1')
  assert.equal(byId.sr_2.platform, 'xiaohongshu')
  assert.equal(byId.sr_2.groupId, '')
  assert.equal(byId.sr_3.platform, 'other')
})

test('platformOfName / groupNameFromSeries', () => {
  assert.equal(platformOfName('X｜B站完整版'), 'bilibili')
  assert.equal(platformOfName('X｜YouTube'), 'youtube')
  assert.equal(platformOfName('X｜小红书'), 'xiaohongshu')
  assert.equal(platformOfName('X'), 'x')
  assert.equal(platformOfName('播客'), 'other')
  assert.equal(groupNameFromSeries('案发之后｜B站完整版'), '案发之后')
  assert.equal(groupNameFromSeries('没有分隔符'), '没有分隔符')
})
