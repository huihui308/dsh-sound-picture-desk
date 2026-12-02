import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildShotWritePrompt,
  buildShotWriteSystem,
  buildTranslateSystem,
  groupShotsIntoSegments,
  normalizeShotLines,
  normalizeTranslatedOutline,
} from '../src/derive.js'

const source = {
  title: 'Edo Justice',
  angle: '一场审讯如何运转',
  structure: 'ordeal',
  chapters: [
    { title: 'You Are Taken', seconds: 90, beats: ['a', 'b', 'c'] },
    { title: 'The Cell', seconds: 120, beats: ['d'] },
  ],
}

test('normalizeTranslatedOutline：按索引对齐，章节数/秒数/beats 数以源为准', () => {
  const outline = normalizeTranslatedOutline({
    title: '江户审讯',
    angle: '一套流程怎么运转',
    chapters: [
      { title: '你被带走', seconds: 999, beats: ['甲', '乙', '丙'] },
      { title: '牢房', seconds: 1, beats: ['丁'] },
    ],
  }, source, 'zh')
  assert.equal(outline.title, '江户审讯')
  assert.equal(outline.structure, 'ordeal')
  assert.equal(outline.chapters.length, 2)
  assert.equal(outline.chapters[0].seconds, 90)
  assert.equal(outline.chapters[1].seconds, 120)
  assert.deepEqual(outline.chapters[0].beats, ['甲', '乙', '丙'])
})

test('normalizeTranslatedOutline：缺章/缺 beat 回落源文', () => {
  const outline = normalizeTranslatedOutline({ chapters: [{ title: '你被带走', beats: ['甲'] }] }, source, 'zh')
  assert.equal(outline.chapters[1].title, 'The Cell')
  assert.deepEqual(outline.chapters[0].beats, ['a', 'b', 'c'])
})

test('normalizeTranslatedOutline：冷开场跟大纲一起翻译，秒数以源为准', () => {
  const withCold = {
    ...source,
    coldOpen: { title: 'Cold Open', seconds: 25, beats: ['x', 'y'] },
  }
  const outline = normalizeTranslatedOutline({
    coldOpen: { title: '冷开场', seconds: 99, beats: ['甲', '乙'] },
    chapters: source.chapters.map(row => ({ ...row })),
  }, withCold, 'zh')
  assert.equal(outline.coldOpen.title, '冷开场')
  assert.equal(outline.coldOpen.seconds, 25)
  assert.deepEqual(outline.coldOpen.beats, ['甲', '乙'])
})

test('normalizeTranslatedOutline：译文缺冷开场时回落源文', () => {
  const withCold = { ...source, coldOpen: { title: 'Cold Open', seconds: 25, beats: ['x'] } }
  const outline = normalizeTranslatedOutline({ chapters: source.chapters.map(row => ({ ...row })) }, withCold, 'zh')
  assert.deepEqual(outline.coldOpen, { title: 'Cold Open', seconds: 25, beats: ['x'] })
})

test('normalizeTranslatedOutline：源文没有冷开场就保持 null', () => {
  const outline = normalizeTranslatedOutline({ chapters: [] }, source, 'zh')
  assert.equal(outline.coldOpen, null)
})

test('normalizeShotLines：每镜恰好一句，缺句抛错，多余忽略', () => {
  const shots = [{}, {}, {}]
  assert.deepEqual(
    normalizeShotLines({ lines: [{ shotIdx: 0, text: '甲' }, { shotIdx: 1, text: '乙' }, { shotIdx: 2, text: '丙' }, { shotIdx: 9, text: '多余' }] }, shots),
    ['甲', '乙', '丙'],
  )
  assert.throws(() => normalizeShotLines({ lines: [{ shotIdx: 0, text: '甲' }] }, shots), /没写出来/)
})

test('groupShotsIntoSegments：每段最多 4 镜，不跨章，英文用空格连接', () => {
  const shots = Array.from({ length: 5 }, (_, i) => ({
    text: `line ${i}`, desc: `desc ${i}`, imagePath: `images/s00${i}.png`, imageAt: null, imageSize: null,
  }))
  const zh = groupShotsIntoSegments({ shots, chapter: '章', language: 'zh' })
  assert.equal(zh.length, 2)
  assert.equal(zh[0].shots.length, 4)
  assert.equal(zh[1].shots.length, 1)
  assert.equal(zh[0].text, 'line 0line 1line 2line 3')
  const en = groupShotsIntoSegments({ shots, chapter: 'Chapter', language: 'en' })
  assert.equal(en[0].text, 'line 0 line 1 line 2 line 3')
  assert.equal(en[0].shots[0].imagePath, 'images/s000.png')
})

test('prompt：翻译提到目标语言，写稿带章节/beats/分镜/时长', () => {
  assert.match(buildTranslateSystem('zh'), /中文/)
  assert.match(buildShotWriteSystem('en'), /English/)
  const prompt = buildShotWritePrompt({
    chapter: { title: '牢房', beats: ['b1', 'b2'] },
    shots: [{ desc: 'a cell', targetSeconds: 5 }, { desc: 'a guard', targetSeconds: 4 }],
    previousTail: '上一章结尾',
    language: 'zh',
  })
  assert.match(prompt, /牢房/)
  assert.match(prompt, /b1/)
  assert.match(prompt, /a cell/)
  assert.match(prompt, /5 秒/)
  assert.match(prompt, /上一章结尾/)
})
