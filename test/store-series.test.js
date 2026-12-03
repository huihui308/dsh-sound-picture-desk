import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyState, migrateState } from '../src/store.js'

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
