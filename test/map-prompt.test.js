// 中国地图类画面：生图模型默认会漏台湾，提示词层补一句完整版图约束。
import test from 'node:test'
import assert from 'node:assert/strict'
import { withCompleteChinaMap } from '../src/images.js'

test('中国地图提示词补上台湾岛与南海诸岛', () => {
  const out = withCompleteChinaMap('Subject: 墙上中国地图轮廓被蓝色色块盖住近九成')
  assert.match(out, /台湾岛/)
  assert.match(out, /南海诸岛/)
  assert.match(out, /与福建省隔海相望/)
})

test('已经写明台湾的提示词不重复追加', () => {
  const text = 'Subject: 中国地图，包含台湾岛'
  assert.equal(withCompleteChinaMap(text), text)
})

test('非地图提示词不动', () => {
  assert.equal(withCompleteChinaMap('Subject: 一张木桌和一把椅子'), 'Subject: 一张木桌和一把椅子')
})
