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

test('chapterTimeline：段上没有 chapter 时按文本推断，不把后几章吞掉', () => {
  const outline = {
    chapters: [
      { title: '1999: The Apartment', seconds: 90, beats: ['Eighteen people met in a Hangzhou apartment in 1999.'] },
      { title: '2003: Taobao', seconds: 90, beats: ['Taobao launched in 2003 and made listings free for sellers.'] },
    ],
  }
  const segments = [
    { text: 'Eighteen people met in a Hangzhou apartment in 1999.', audioSecs: 10 },
    { text: 'The apartment was cramped, and the company had no revenue yet.', audioSecs: 10 },
    { text: 'Taobao launched in 2003 and made listings free for sellers.', audioSecs: 20 },
    { text: 'Sellers could open a shop at no cost, and buyers paid no fee either.', audioSecs: 20 },
  ]
  const rows = chapterTimeline(segments, outline, { overlap: 0, offset: 0 })
  assert.deepEqual(rows, [
    { title: '1999: The Apartment', start: 0 },
    { title: '2003: Taobao', start: segmentSpan(10) * 2 },
  ])
})

test('chapterTimeline：片头/封面后补一条 Intro 00:00', () => {
  const rows = chapterTimeline([{ chapter: '第一章', audioSecs: 10 }], null, { offset: 3.8 })
  assert.equal(rows[0].title, 'Intro')
  assert.equal(rows[0].start, 0)
  assert.equal(rows[1].start, 3.8)
})
