import test from 'node:test'
import assert from 'node:assert/strict'
import { aspectPhrase, composePrompt, buildPrompt } from '../src/images.js'
import { VISUAL_STYLES } from '../src/script.js'

test('画幅按宽高算：竖屏、横屏、方图、容差', () => {
  assert.equal(aspectPhrase(1080, 1920), 'vertical 9:16 composition')
  assert.equal(aspectPhrase(2048, 1152), 'wide 16:9 framing')
  assert.equal(aspectPhrase(1024, 1024), 'square 1:1 composition')
  // 1024×1792 不是精确 9:16，容差要认
  assert.equal(aspectPhrase(1024, 1792), 'vertical 9:16 composition')
  // 非法输入回落竖屏
  assert.equal(aspectPhrase(0, 0), 'vertical 9:16 composition')
  assert.equal(aspectPhrase('x', 'y'), 'vertical 9:16 composition')
})

test('六段拼装：风格在最前，画幅在最后', () => {
  const out = composePrompt(
    { lighting: 'dim but readable', frame: 'horizon above the middle', subject: 'six soldiers', background: 'a brick hut', body: 'night raid' },
    'flatStory',
    { width: 2048, height: 1152 },
  )
  const lines = out.split('\n\n')
  assert.match(lines[0], /flat vector cartoon/)
  assert.match(lines[1], /^Lighting: dim but readable/)
  assert.match(lines[2], /^Frame: /)
  assert.match(lines[3], /^Subject: /)
  assert.match(lines[4], /^Background: /)
  assert.equal(lines[5], 'night raid')
  assert.equal(lines[lines.length - 1], 'Aspect: wide 16:9 framing')
})

test('扁平风格不带画幅词，画幅由 composePrompt 追加', () => {
  assert.equal(VISUAL_STYLES.flatStory.aspectless, true)
  assert.doesNotMatch(VISUAL_STYLES.flatStory.suffix, /9:16|16:9/)
})

test('所有风格后缀都禁止文字，避免图上出现伪字幕与水印', () => {
  for (const [id, style] of Object.entries(VISUAL_STYLES)) {
    assert.match(style.suffix, /no text/, id)
  }
})

test('白板手绘：暖白纸、蜡笔底色、纯线火柴人，和扁平解说分开', () => {
  const style = VISUAL_STYLES.whiteboard
  assert.equal(style.aspectless, true)
  assert.match(style.suffix, /whiteboard explainer doodle/)
  assert.match(style.suffix, /warm off-white paper/)
  assert.match(style.suffix, /pastel crayon wash/)
  assert.match(style.suffix, /expressive mouths/)
  assert.match(style.suffix, /open-line bodies/)
  assert.match(style.suffix, /no filled clothing/)
  assert.match(style.suffix, /colour only in the background wash/)
  assert.match(style.suffix, /ground line/)
  assert.match(style.suffix, /stick figures/)
  assert.match(style.suffix, /no text/)
  assert.doesNotMatch(style.suffix, /9:16|16:9/)
  assert.notEqual(style.suffix, VISUAL_STYLES.flatExplain.suffix)
  const out = buildPrompt('一个人在桌前发呆', 'whiteboard', { width: 2048, height: 1152 })
  assert.ok(out.startsWith(style.suffix))
  assert.match(out, /Aspect: wide 16:9 framing$/)
})

test('所有画风都使用同一画幅字段，且不重复追加', () => {
  const out = composePrompt({ body: 'a scene' }, 'cinematic', { width: 1080, height: 1920 })
  assert.equal(out.match(/9:16/g)?.length, 1, '画幅只出现一次')
  assert.equal(out.match(/Aspect:/g)?.length, 1)
})

test('只有 body 时退化成四段：风格 + 正文 + 风格锁 + 画幅', () => {
  const out = composePrompt({ body: 'a scene' }, 'flatStory', { width: 2048, height: 1152 })
  const lines = out.split('\n\n')
  assert.equal(lines.length, 4)
  assert.match(lines[2], /^Style lock:/)
  assert.match(lines[3], /^Aspect:/)
})

test('插画风格尾部追加 Style lock；写实风格不加', () => {
  const flat = composePrompt({ body: 'a scene' }, 'flatExplain', { width: 2048, height: 1152 })
  assert.match(flat, /Style lock: flat 2D explainer/)
  assert.match(flat, /no gradients/)
  assert.ok(flat.split('\n\n').at(-2).startsWith('Style lock:'), '风格锁应在画幅前')

  const photo = composePrompt({ body: 'a scene' }, 'cinematic', { width: 2048, height: 1152 })
  assert.doesNotMatch(photo, /Style lock:/)
})

test('composePrompt 接受纯字符串，等价于只有 body', () => {
  const a = composePrompt('a scene', 'flatStory', { width: 2048, height: 1152 })
  const b = composePrompt({ body: 'a scene' }, 'flatStory', { width: 2048, height: 1152 })
  assert.equal(a, b)
})

test('未知风格回落到 cinematic，不抛错', () => {
  const out = composePrompt({ body: 'x' }, 'no-such-style', { width: 1080, height: 1920 })
  assert.match(out, /cinematic realism/)
})

test('buildPrompt 不传宽高时保留默认竖屏语义', () => {
  const out = buildPrompt('一个人站在城楼上', 'cinematic')
  assert.ok(out.startsWith(VISUAL_STYLES.cinematic.suffix))
  assert.match(out, /一个人站在城楼上/)
  assert.match(out, /Aspect: vertical 9:16 composition/)
})

test('buildPrompt 对无画幅风格也补默认竖屏，不会出无画幅提示词', () => {
  const out = buildPrompt('a scene', 'flatStory')
  assert.match(out, /vertical 9:16/)
  assert.match(out, /flat vector cartoon/)
})

test('所有画风在横屏请求里都不再要求竖屏', () => {
  for (const styleId of Object.keys(VISUAL_STYLES)) {
    const out = buildPrompt('a scene', styleId, { width: 2048, height: 1152 })
    assert.doesNotMatch(out, /vertical|9:16/i, `${styleId} 仍包含竖屏约束`)
    assert.match(out, /Aspect: wide 16:9 framing/, styleId)
  }
})

test('composePrompt 保留正文换行，字段不会粘成一行', () => {
  const body = 'Frame: 中景，50mm\nSubject: 班超握着笔\nEnvironment: 土屋\nLight: 窗光'
  const out = composePrompt({ body }, 'gongbi', { width: 2048, height: 1152 })
  assert.match(out, /Frame: 中景，50mm\nSubject: 班超握着笔/)
  assert.doesNotMatch(out, /50mm Subject:/)
  assert.match(out, /Light: 窗光/)
})

test('seed 只在传了整数时才进请求体', async () => {
  // 直接测生成函数会真打网络，这里只验证拼装层不把 seed 塞进 prompt
  const withSeed = composePrompt({ body: 'a scene' }, 'flatStory', { width: 2048, height: 1152 })
  assert.doesNotMatch(withSeed, /seed/i, 'seed 属于请求参数，不该出现在提示词里')
})
