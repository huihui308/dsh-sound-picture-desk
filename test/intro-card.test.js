import test from 'node:test'
import assert from 'node:assert/strict'
import { buildIntroHtml } from '../src/render.js'

test('片头卡不引用任何外网脚本（离线渲染时 CDN 挂了会整条片头失败）', () => {
  const html = buildIntroHtml({ title: '玄武门之夜', subtitle: '一场政变', width: 1080, height: 1920, seconds: 3 })
  assert.ok(!/https?:\/\//.test(html), '片头 HTML 不能引用外网资源')
  assert.ok(!/cdn\.jsdelivr/.test(html))
  // 动画必须留在页面里，否则 HyperFrames 只会渲染一张静帧
  assert.match(html, /@keyframes t-in/)
  assert.match(html, /@keyframes r-in/)
  assert.match(html, /@keyframes s-in/)
})

test('片头卡用 pad 动画撑满目标时长，并写入 data-duration', () => {
  const html = buildIntroHtml({ title: 'T', subtitle: 'S', width: 1080, height: 1920, seconds: 3 })
  assert.match(html, /#pad\{[^}]*animation:pad 3s/)
  assert.match(html, /data-duration="3"/)
  // 换时长时两处都要跟着变，否则正片和字幕偏移对不上
  const longer = buildIntroHtml({ title: 'T', subtitle: 'S', width: 1080, height: 1920, seconds: 5 })
  assert.match(longer, /#pad\{[^}]*animation:pad 5s/)
  assert.match(longer, /data-duration="5"/)
})

test('片头卡转义标题和副标题，宽高取偶数', () => {
  const html = buildIntroHtml({
    title: '<script>alert(1)</script>', subtitle: 'a & "b"', width: 1081, height: 1921, seconds: 3,
  })
  assert.ok(!html.includes('<script>alert(1)</script>'))
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(html.includes('a &amp; &quot;b&quot;'))
  assert.match(html, /data-width="1082"/)
  assert.match(html, /data-height="1922"/)
})
