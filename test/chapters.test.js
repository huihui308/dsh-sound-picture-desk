// 章节推断：老项目的 segments 可能没写 chapter，派生和章节时间轴不能因此全并到第 1 章。
import test from 'node:test'
import assert from 'node:assert/strict'
import { inferChapterIndex, inferChapterIndexes, repairSegmentChapters } from '../src/chapters.js'

const outline = {
  coldOpen: { title: 'Cold Open', seconds: 25, beats: ['An 18.2 billion yuan fine lands in 2021.'] },
  chapters: [
    { title: '1999: The Apartment', seconds: 90, beats: ['In 1999, eighteen people met in a Hangzhou apartment.'] },
    { title: '2003: Taobao', seconds: 90, beats: ['Taobao launched in 2003 and made listings free for sellers.'] },
    { title: '2021: The Fine', seconds: 90, beats: ['The 18.228 billion yuan antitrust fine was announced in 2021.'] },
  ],
}

const zhOutline = {
  chapters: [
    { title: '1999：公寓', seconds: 90, beats: ['1999 年，十八个人在杭州湖畔花园的公寓里成立阿里巴巴。'] },
    { title: '2003：淘宝', seconds: 90, beats: ['2003 年 5 月 10 日，淘宝网上线，对买卖双方免费。'] },
    { title: '2021：罚单', seconds: 90, beats: ['2021 年 4 月，市场监管总局开出 182.28 亿元罚单。'] },
  ],
}

test('inferChapterIndex：标题精确匹配优先', () => {
  assert.equal(inferChapterIndex({ chapter: '2003: Taobao', text: '无关内容' }, outline), 1)
  assert.equal(inferChapterIndex({ chapter: '2003：淘宝', text: '无关内容' }, zhOutline), 1)
})

test('inferChapterIndex：段文本和本章 beats 重叠时能认出来（英文）', () => {
  const text = 'Taobao launched in 2003 with free listings, and sellers could open a shop at no cost.'
  assert.equal(inferChapterIndex({ text }, outline), 1)
})

test('inferChapterIndex：段文本和本章 beats 重叠时能认出来（中文）', () => {
  const text = '2003 年 5 月 10 日，淘宝网上线，开店免费、交易免费，eBay 收佣金。'
  assert.equal(inferChapterIndex({ text }, zhOutline), 1)
})

test('inferChapterIndex：冷开场标题返回 -1', () => {
  assert.equal(inferChapterIndex({ chapter: 'Cold Open', text: '无关' }, outline), -1)
})

test('inferChapterIndex：完全对不上时按段位置比例落到后面的章，不永远回到第 1 章', () => {
  assert.equal(inferChapterIndex({ text: 'zzzz' }, outline, { segmentIndex: 0, segmentCount: 3 }), 0)
  assert.equal(inferChapterIndex({ text: 'zzzz' }, outline, { segmentIndex: 2, segmentCount: 3 }), 2)
})

test('repairSegmentChapters：把错标的 chapter 改回文本匹配的章', () => {
  const item = {
    outline,
    segments: [
      { text: 'Taobao launched in 2003 and made listings free for sellers.', chapter: '1999: The Apartment' },
      { text: 'The 18.228 billion yuan antitrust fine was announced in 2021.', chapter: '1999: The Apartment' },
    ],
  }
  const result = repairSegmentChapters(item)
  assert.equal(result.changed, 2)
  assert.deepEqual(result.segments.map(row => row.chapter), ['2003: Taobao', '2021: The Fine'])
})

test('repairSegmentChapters：冷开场标题保持不变', () => {
  const item = {
    outline,
    segments: [
      { text: 'An 18.2 billion yuan fine lands in 2021.', chapter: 'Cold Open' },
      { text: 'Taobao launched in 2003 and made listings free for sellers.', chapter: '1999: The Apartment' },
    ],
  }
  const result = repairSegmentChapters(item)
  assert.deepEqual(result.segments.map(row => row.chapter), ['Cold Open', '2003: Taobao'])
})

test('inferChapterIndexes：同一组段按顺序推断且单调不倒退', () => {
  const segments = [
    { text: 'In 1999, eighteen people met in a Hangzhou apartment.' },
    { text: 'Taobao launched in 2003 and made listings free for sellers.' },
    { text: 'The 18.228 billion yuan antitrust fine was announced in 2021.' },
  ]
  assert.deepEqual(inferChapterIndexes(segments, outline), [0, 1, 2])
})
