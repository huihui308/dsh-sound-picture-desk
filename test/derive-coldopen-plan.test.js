// 派生项目里有冷开场时，分镜计划的章节索引要能认出来：冷开场 = -1，正片仍是 0..n。
import test from 'node:test'
import assert from 'node:assert/strict'
import { flattenShotPlan, outlineChapterFor } from '../src/host.js'

test('flattenShotPlan：冷开场镜头标 chapterIdx=-1，正片章节序号不变', () => {
  const source = {
    outline: {
      coldOpen: { title: 'Cold Open', seconds: 25, beats: ['hook'] },
      chapters: [{ title: 'Ch1', seconds: 90 }, { title: 'Ch2', seconds: 90 }],
    },
    segments: [
      { chapter: 'Cold Open', shots: [{ imagePath: 'images/s001-1.png', prompt: 'a' }] },
      { chapter: 'Ch1', shots: [{ imagePath: 'images/s002-1.png', prompt: 'b' }] },
      { chapter: 'Ch2', shots: [{ imagePath: 'images/s003-1.png', prompt: 'c' }] },
    ],
  }
  const plan = flattenShotPlan(source)
  assert.deepEqual(plan.map(row => row.chapterIdx), [-1, 0, 1])
  assert.deepEqual(plan.map(row => row.chapter), ['Cold Open', 'Ch1', 'Ch2'])
})

test('flattenShotPlan：源段没有 chapter 时按文本推断，不把整章并到第 1 章', () => {
  const source = {
    outline: {
      chapters: [
        { title: '1999: The Apartment', seconds: 90, beats: ['Eighteen people met in a Hangzhou apartment in 1999.'] },
        { title: '2003: Taobao', seconds: 90, beats: ['Taobao launched in 2003 and made listings free for sellers.'] },
      ],
    },
    segments: [
      { text: 'Eighteen people met in a Hangzhou apartment in 1999.', shots: [{ imagePath: 'images/s001-1.png', prompt: 'a' }] },
      { text: 'Taobao launched in 2003 and made listings free for sellers.', shots: [{ imagePath: 'images/s002-1.png', prompt: 'b' }] },
    ],
  }
  const plan = flattenShotPlan(source)
  assert.deepEqual(plan.map(row => row.chapterIdx), [0, 1])
  assert.deepEqual(plan.map(row => row.chapter), ['1999: The Apartment', '2003: Taobao'])
})

test('outlineChapterFor：-1 取冷开场，正常索引取章节，缺失回落空章', () => {
  const outline = {
    coldOpen: { title: 'Cold Open', seconds: 25, beats: ['hook'] },
    chapters: [{ title: 'Ch1', beats: ['b'] }],
  }
  assert.equal(outlineChapterFor(outline, -1).title, 'Cold Open')
  assert.equal(outlineChapterFor(outline, 0).title, 'Ch1')
  assert.deepEqual(outlineChapterFor(outline, 5), { title: '', beats: [] })
})
