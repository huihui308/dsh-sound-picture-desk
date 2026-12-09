import test from 'node:test'
import assert from 'node:assert/strict'
import { topicKeyOf } from '../src/host.js'

test('题目分组：上/下集与长版落到同一个 key', () => {
  const up = { title: '十一号尸体（上）：大雾、废车与第一具尸体', topic: '' }
  const down = { title: '十一号尸体（下）：花房里的证词', topic: '' }
  const long = { title: '十一号尸体：鹤岗1·28大案如何被一处文身认出', topic: '' }
  assert.equal(topicKeyOf(up), '十一号尸体')
  assert.equal(topicKeyOf(down), '十一号尸体')
  assert.equal(topicKeyOf(long), '十一号尸体')
})

test('题目分组：显式 topic 优先，括号标记在副标题前也能去掉', () => {
  const en = { title: 'Body No. 11: How a Tattoo Cracked the Case（上）', topic: 'Body No. 11' }
  assert.equal(topicKeyOf(en), 'bodyno11')
  assert.equal(topicKeyOf({ title: '（下）十一号尸体：另一条线', topic: '' }), '十一号尸体')
})
