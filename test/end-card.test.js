import test from 'node:test'
import assert from 'node:assert/strict'
import { buildEndCardHtml } from '../src/render.js'

test('片尾卡不引用外网脚本，动画写在页面里', () => {
  const html = buildEndCardHtml({ title: '阿里巴巴 1999-2026', subtitle: '订阅一下', width: 1920, height: 1080, seconds: 4 })
  assert.ok(!/https?:\/\//.test(html), '片尾 HTML 不能引用外网资源')
  assert.match(html, /@keyframes t-in/)
  assert.match(html, /@keyframes r-in/)
  assert.match(html, /@keyframes s-in/)
})

test('片尾卡用 pad 动画撑满目标时长', () => {
  const html = buildEndCardHtml({ title: 'T', subtitle: 'S', width: 1920, height: 1080, seconds: 4 })
  assert.match(html, /#pad\{[^}]*animation:pad 4s/)
  assert.match(html, /data-duration="4"/)
  const longer = buildEndCardHtml({ title: 'T', subtitle: 'S', width: 1920, height: 1080, seconds: 6 })
  assert.match(longer, /#pad\{[^}]*animation:pad 6s/)
  assert.match(longer, /data-duration="6"/)
})

test('片尾卡转义文案、宽高取偶数，空 eyebrow/note 不渲染多余节点', () => {
  const html = buildEndCardHtml({
    title: '<b>x</b>', subtitle: 'a & "b"', width: 1921, height: 1081, seconds: 4,
  })
  assert.ok(!html.includes('<b>x</b>'))
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;'))
  assert.ok(html.includes('a &amp; &quot;b&quot;'))
  assert.match(html, /data-width="1922"/)
  assert.match(html, /data-height="1082"/)
  assert.ok(!html.includes('class="eyebrow"'))
  assert.ok(!html.includes('class="note"'))
})

test('片尾卡标题过长时收字号，避免换行出画', () => {
  const short = buildEndCardHtml({ title: '短标题', width: 1920, height: 1080 })
  const long = buildEndCardHtml({ title: '阿里巴巴的整个历史，十六分钟讲完这一家公司', width: 1920, height: 1080 })
  const size = html => Number(/h1\{[^}]*font-size:(\d+)px/.exec(html)[1])
  assert.ok(size(long) < size(short), '长标题应该比短标题字号小')
})
