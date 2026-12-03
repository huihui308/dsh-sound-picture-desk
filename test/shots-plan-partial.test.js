// 批间落盘：只写整段都拿到提示词的段，任务超时也不会把已切好的段一起丢掉。
import test from 'node:test'
import assert from 'node:assert/strict'
import { applySentenceShotRows } from '../src/host.js'

const PROMPT = label => `Frame: 中景\nSubject: ${label}\nEnvironment: 土屋\nLight: 窗光`

function fixture() {
  const target = {
    segments: [
      { id: 'seg_1', idx: 0, text: 'A。B。', imagePrompt: '', shots: [] },
      { id: 'seg_2', idx: 1, text: 'C。D。', imagePrompt: '', shots: [] },
    ],
  }
  const rows = [
    { seg: target.segments[0], sentences: ['A。', 'B。'] },
    { seg: target.segments[1], sentences: ['C。', 'D。'] },
  ]
  const collected = new Map([
    ['seg_1', [PROMPT('甲'), PROMPT('乙')]],
    ['seg_2', [PROMPT('丙'), '']],
  ])
  return { target, rows, collected }
}

test('批间落盘只写整段完成的段，半成品留给下一次', () => {
  const { target, rows, collected } = fixture()
  const saved = applySentenceShotRows(target, rows, collected, { onlyComplete: true })
  assert.equal(saved, 1)
  assert.equal(target.segments[0].shots.length, 2)
  assert.equal(target.segments[1].shots.length, 0, '缺句的段不能写半成品')
  assert.equal(target.render, null)
})

test('最终收尾允许缺句兜底，把所有请求段写完', () => {
  const { target, rows, collected } = fixture()
  applySentenceShotRows(target, rows, collected, { onlyComplete: false })
  assert.equal(target.segments[0].shots.length, 2)
  assert.equal(target.segments[1].shots.length, 2)
  assert.match(target.segments[1].shots[1].prompt, /^Frame: 中景/, '漏句借同段骨架兜底')
  assert.match(target.segments[1].shots[1].prompt, /Subject: D。/, '内容仍用这一句自己的旁白')
  assert.equal(target.segments[1].shots[1].needsRepair, true, '兜底句必须标记待补切')
  assert.equal(target.segments[1].shots[1].promptSource, 'fallback')
  assert.equal(target.segments[0].shots[0].needsRepair, false)
  assert.equal(target.segments[0].shots[0].promptSource, 'model')
})

test('模型漏句时复用上一版合格提示词和图片，不把好数据降级', () => {
  const target = {
    segments: [{
      id: 'seg_1', idx: 0, text: 'A。', imagePrompt: '',
      shots: [{
        id: 'shot_1', idx: 0, text: 'A。', prompt: PROMPT('甲'),
        imagePath: 'images/s001-1.png', imageAt: 123, imageSize: '1x1',
        promptSource: 'model', needsRepair: false,
      }],
    }],
  }
  const rows = [{ seg: target.segments[0], sentences: ['A。'] }]
  const collected = new Map([['seg_1', ['']]])
  applySentenceShotRows(target, rows, collected, { onlyComplete: false })
  assert.equal(target.segments[0].shots[0].prompt, PROMPT('甲'))
  assert.equal(target.segments[0].shots[0].imagePath, 'images/s001-1.png')
  assert.equal(target.segments[0].shots[0].needsRepair, false)
})
