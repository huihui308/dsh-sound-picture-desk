// 结构化逐句提示词的形象短卡：只补人物，不把场景卡塞进室内镜头；
// 短卡放在 Subject 之后、Environment 之前，别占住句尾。
import test from 'node:test'
import assert from 'node:assert/strict'
import { anchorHint, withAnchorHint } from '../src/host.js'

const item = {
  anchors: [
    { name: '班超', kind: 'person', desc: '四十岁上下的中原男子，靛青长袍，左腰环首刀', approved: 'anchors/ban.png' },
    { name: '洛阳', kind: 'scene', desc: '中原都城的城门与街市，夯土城墙', approved: 'anchors/luoyang.png' },
  ],
}
const prompt = 'Frame: 中景\nSubject: 班超在洛阳城内抄书\nEnvironment: 洛阳城内抄书廊房\nLight: 窗光'

test('compact 短卡只补人物，不把场景卡塞进室内镜头', () => {
  const compact = anchorHint(item, prompt, { compact: true })
  assert.match(compact, /班超/)
  assert.doesNotMatch(compact, /洛阳/)
  assert.match(compact, /^Consistency: /)
})

test('完整形象约束仍然保留场景卡（老提示词路径不变）', () => {
  const full = anchorHint(item, prompt)
  assert.match(full, /班超/)
  assert.match(full, /洛阳/)
  assert.match(full, /^；关键形象必须与下列设定一致/)
})

test('短卡插在 Subject 之后、Environment 之前', () => {
  const compact = anchorHint(item, prompt, { compact: true })
  const out = withAnchorHint(prompt, compact, { compact: true })
  const lines = out.split('\n')
  const subject = lines.findIndex(line => line.startsWith('Subject:'))
  const consistency = lines.findIndex(line => line.startsWith('Consistency:'))
  const environment = lines.findIndex(line => line.startsWith('Environment:'))
  assert.ok(subject >= 0 && consistency > subject, 'Consistency 应在 Subject 之后')
  assert.ok(environment > consistency, 'Consistency 应在 Environment 之前')
})

test('老提示词没有 Subject 段时短卡追加在末尾', () => {
  const out = withAnchorHint('一个老式提示词', 'Consistency: 班超', { compact: true })
  assert.equal(out, '一个老式提示词\n\nConsistency: 班超')
})
