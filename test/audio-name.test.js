// 旁白文件名：重配同一段必须沿用原文件，冷开场必须用独立前缀。
// 补冷开场会把 segments[].idx 整体后移；再按 idx 命名就会覆盖第一章的 s001.mp3。
import test from 'node:test'
import assert from 'node:assert/strict'
import { audioNameFor } from '../src/host.js'

test('重配已有段时沿用原 audioPath，不按后移后的 idx 改名', () => {
  assert.equal(audioNameFor({ idx: 1, audioPath: 'audio/s001.mp3' }), 's001.mp3')
  assert.equal(audioNameFor({ idx: 2, audioPath: 'audio/s002.mp3' }), 's002.mp3')
})

test('冷开场优先用 audioPrefix，避免占用正片 s001', () => {
  assert.equal(audioNameFor({ idx: 0, audioPrefix: 'cold' }), 'cold.mp3')
  assert.equal(audioNameFor({ idx: 0, audioPrefix: 'cold', audioPath: 'audio/s001.mp3' }), 's001.mp3')
})

test('没有 audioPrefix 的旧冷开场段回落到 imagePrefix（cold）', () => {
  assert.equal(audioNameFor({ idx: 0, imagePrefix: 'cold' }), 'cold.mp3')
})

test('普通段沿用 imagePrefix，补段后不会和相邻段撞名', () => {
  assert.equal(audioNameFor({ idx: 1, imagePrefix: 's001' }), 's001.mp3')
  assert.equal(audioNameFor({ idx: 2, imagePrefix: 's002' }), 's002.mp3')
})

test('没有任何前缀时按段号命名；非法路径不采用', () => {
  assert.equal(audioNameFor({ idx: 4 }), 's005.mp3')
  assert.equal(audioNameFor({ idx: 4, audioPath: '../etc/passwd' }), 's005.mp3')
  assert.equal(audioNameFor({ idx: 4, imagePrefix: 'a/b' }), 's005.mp3')
})
