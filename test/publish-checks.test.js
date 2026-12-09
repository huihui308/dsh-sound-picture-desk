import test from 'node:test'
import assert from 'node:assert/strict'
import { publishChecks } from '../src/host.js'

test('文案超限产生 error，视频超限只 warn', () => {
  const publish = {
    variants: {
      xiaohongshu: { title: '中'.repeat(21), body: '正文内容', tags: [] },
      x: { text: '一条正常帖子' },
    },
    cover: null,
  }
  const video = { secs: 200, bytes: 3 * 1024 ** 3, width: 1080, height: 1920 }
  const checks = publishChecks(publish, ['xiaohongshu', 'x'], video, false)
  const errors = checks.filter(row => row.state === 'error')
  assert.equal(errors.length, 1)
  assert.equal(errors[0].platform, 'xiaohongshu')
  assert.ok(checks.some(row => row.id === 'video-secs' && row.state === 'warn'))
  assert.ok(checks.some(row => row.id === 'video-bytes' && row.state === 'warn'))
})

test('YouTube 16:9 不再被误报为横屏，竖屏才提示', () => {
  const chapters = [{ start: 0, title: 'A' }, { start: 60, title: 'B' }, { start: 120, title: 'C' }]
  const publish = { variants: { youtube: { title: 'T', description: 'x'.repeat(300), tags: ['a', 'b', 'c'], alteredContent: true } } }
  const landscape = publishChecks(publish, ['youtube'], { width: 1920, height: 1080, secs: 600, bytes: 1000 }, false, { chapters })
  assert.ok(!landscape.some(row => row.id === 'video-ratio'))
  const portrait = publishChecks(publish, ['youtube'], { width: 1080, height: 1920, secs: 600, bytes: 1000 }, false, { chapters })
  assert.ok(portrait.some(row => row.id === 'video-ratio' && row.state === 'warn'))
  assert.match(portrait.find(row => row.id === 'video-ratio').fix, /16:9/)
})

test('英文 YouTube 描述按英文披露文案计数，超 5000 会挡住导出', () => {
  const chapters = [{ start: 0, title: 'A' }, { start: 60, title: 'B' }, { start: 120, title: 'C' }]
  const variant = { title: 'T', description: 'x'.repeat(4940), tags: ['a', 'b', 'c'], alteredContent: true }
  const publish = { variants: { youtube: variant } }
  const en = publishChecks(publish, ['youtube'], null, false, { chapters, language: 'en' })
  assert.equal(en.find(row => row.id === 'description')?.state, 'error')
  const zh = publishChecks(publish, ['youtube'], null, false, { chapters, language: 'zh' })
  assert.equal(zh.find(row => row.id === 'description')?.state, 'ok')
})

test('YouTube 有章节时空描述仍算「还没填」', () => {
  const chapters = [{ start: 0, title: 'A' }, { start: 60, title: 'B' }, { start: 120, title: 'C' }]
  const publish = { variants: { youtube: { title: 'T', description: '', tags: ['a', 'b', 'c'], alteredContent: true } } }
  const checks = publishChecks(publish, ['youtube'], null, false, { chapters, language: 'zh' })
  const row = checks.find(check => check.id === 'description')
  assert.equal(row.state, 'error')
  assert.equal(row.detail, '还没填')
})

test('文案都合规、只有视频超限时没有阻断项', () => {
  const publish = {
    variants: {
      xiaohongshu: { title: '正常标题', body: '正常正文', tags: ['唐朝'] },
      x: { text: '正常帖子' },
    },
    cover: { width: 1080, height: 1440 },
  }
  const checks = publishChecks(publish, ['xiaohongshu', 'x'], { secs: 200, bytes: 3 * 1024 ** 3, width: 1080, height: 1920 }, true)
  assert.equal(checks.filter(row => row.state === 'error').length, 0)
})

test('横屏长片发小红书：有竖版就按 1080×1920 检查，缺竖版只 warn', () => {
  const publish = {
    variants: { xiaohongshu: { title: '正常标题', body: '正常正文', tags: ['历史', '案件'] } },
    cover: { width: 1080, height: 1440 },
  }
  const video = { width: 1920, height: 1080, secs: 600, bytes: 1000 }
  const missing = publishChecks(publish, ['xiaohongshu'], video, true)
  assert.equal(missing.find(row => row.id === 'xiaohongshu-vertical')?.state, 'warn')

  const vertical = { width: 1080, height: 1920, secs: 600, bytes: 900 }
  const ready = publishChecks(publish, ['xiaohongshu'], video, true, { vertical, verticalExists: true })
  assert.equal(ready.find(row => row.id === 'xiaohongshu-vertical')?.state, 'ok')
  assert.ok(ready.some(row => row.id === 'video' && /1080×1920/.test(row.detail)))
  assert.ok(!ready.some(row => row.id === 'video-ratio'))
})
