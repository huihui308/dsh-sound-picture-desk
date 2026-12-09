import test from 'node:test'
import assert from 'node:assert/strict'

import { buildAssFromCues, parseSrt } from '../src/render.js'

test('parseSrt：沿用成片时间轴，不重新推算句界', () => {
  const cues = parseSrt([
    '1',
    '00:00:00,800 --> 00:00:04,713',
    '近百万工资款没被抢走，',
    '现场却留下十一具尸体。',
    '',
    '2',
    '00:00:04,713 --> 00:00:08,540',
    '劫匪烧掉了同伙的脸。',
    '',
  ].join('\n'))
  assert.equal(cues.length, 2)
  assert.equal(cues[0].start, 0.8)
  assert.equal(cues[0].end, 4.713)
  assert.equal(cues[0].text, '近百万工资款没被抢走，现场却留下十一具尸体。')
  assert.equal(cues[1].start, 4.713)
  assert.equal(cues[1].end, 8.54)
})

test('parseSrt：坏块/倒序时间直接跳过', () => {
  const cues = parseSrt([
    '1',
    '00:00:02,000 --> 00:00:01,000',
    '倒序',
    '',
    '2',
    'not a timestamp',
    '坏块',
    '',
    '3',
    '00:00:03,000 --> 00:00:04,000',
    '',
    '',
  ].join('\n'))
  assert.deepEqual(cues, [])
})

test('buildAssFromCues：竖版字号/画布/行宽，时间轴不改', () => {
  const ass = buildAssFromCues([
    { start: 1, end: 2.5, text: '这是一句需要重新折行的竖版字幕，因为横屏的行宽在竖屏里会溢出。' },
  ], { width: 1080, height: 1920, language: 'zh' })
  assert.match(ass, /PlayResX: 1080/)
  assert.match(ass, /PlayResY: 1920/)
  assert.match(ass, /Dialogue: 0,0:00:01\.00,0:00:02\.50,Default/)
  const line = ass.split('\n').find(row => row.startsWith('Dialogue:'))
  // 竖屏中文 17 字一行；长句必须出现换行，不能整句塞一行
  assert.match(line, /\\N/)
})

test('parseSrt：中英混排只在 ASCII 词之间补空格', () => {
  const cues = parseSrt([
    '1',
    '00:00:00,000 --> 00:00:03,000',
    '这是关于 machine',
    'learning 和深度学习的',
    '一段说明。',
    '',
  ].join('\n'))
  assert.equal(cues[0].text, '这是关于 machine learning 和深度学习的一段说明。')
})
