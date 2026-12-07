// 风格板：每个插画风格一张无人物参考图，生图时挂在参考图第一位。
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStyleSheetPrompt, styleSheetFile, styleSheetStyles } from '../src/styleSheets.js'

test('styleSheetFile：插画风格落到 assets/style-sheets/<style>.png，写实风格不生成', () => {
  assert.equal(
    styleSheetFile('/home/x', 'flatExplain'),
    '/home/x/sound-picture-desk/assets/style-sheets/flatExplain.png',
  )
  assert.equal(styleSheetFile('/home/x', 'cinematic'), '')
  assert.equal(styleSheetFile('/home/x', '../flatExplain'), '')
  assert.ok(styleSheetStyles().includes('flatExplain'))
  assert.ok(!styleSheetStyles().includes('cinematic'))
})

test('buildStyleSheetPrompt：材质样张、无可辨认物体、带风格锁和画幅', () => {
  const prompt = buildStyleSheetPrompt('flatExplain')
  assert.match(prompt, /flat 2D explainer/)
  assert.match(prompt, /材质样张|打样卡/)
  assert.match(prompt, /没有圆形、方形、三角形等闭合几何体/)
  assert.match(prompt, /没有家具|没有桌子/)
  assert.match(prompt, /没有人物/)
  assert.doesNotMatch(prompt, /一张木桌|三把空椅/)
  assert.match(prompt, /Style lock: flat 2D explainer/)
  assert.match(prompt, /Aspect: wide 16:9 framing$/)
})

test('buildStyleSheetPrompt：写实风格返回空串，不生成风格板', () => {
  assert.equal(buildStyleSheetPrompt('cinematic'), '')
  assert.equal(buildStyleSheetPrompt('dark'), '')
})
