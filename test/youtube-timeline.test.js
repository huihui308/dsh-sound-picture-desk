import test from 'node:test'
import assert from 'node:assert/strict'
import { chapterTimeline, formatTimestamp } from '../src/timing.js'
import { segmentSpan } from '../src/render.js'

test('formatTimestamp：分秒与时分秒', () => {
  assert.equal(formatTimestamp(0), '0:00')
  assert.equal(formatTimestamp(65), '1:05')
  assert.equal(formatTimestamp(3661), '1:01:01')
})

test('chapterTimeline：按段累加，章节起点落在首段', () => {
  const segments = [
    { chapter: '第一章', audioSecs: 10 },
    { chapter: '第一章', audioSecs: 10 },
    { chapter: '第二章', audioSecs: 20 },
  ]
  const rows = chapterTimeline(segments, null, { overlap: 0, offset: 0 })
  assert.deepEqual(rows, [
    { title: '第一章', start: 0 },
    { title: '第二章', start: segmentSpan(10) * 2 },
  ])
})

test('chapterTimeline：片头/封面后补一条 Intro 00:00', () => {
  const rows = chapterTimeline([{ chapter: '第一章', audioSecs: 10 }], null, { offset: 3.8 })
  assert.equal(rows[0].title, 'Intro')
  assert.equal(rows[0].start, 0)
  assert.equal(rows[1].start, 3.8)
})
