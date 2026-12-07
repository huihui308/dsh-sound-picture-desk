// 英文字幕不能按中文字数硬切：一行 17 个字符会把单词劈成两半。
// 中文仍按 17 个汉字一行，不受影响。
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildAss, buildSrt, layoutCues } from '../src/render.js'

const ENGLISH = 'China was ahead for seven hundred years, but Britain industrialized first. The answer is not technology alone; it is coal, colonies, and a very specific set of institutions.'

function srtLines(srt) {
  return srt
    .split('\n')
    .filter(line => line && !/^\d+$/.test(line) && !line.includes('-->'))
    .flatMap(line => line.split('\n'))
}

test('英文 SRT 按单词换行，不把单词切成两半', () => {
  const srt = buildSrt([{ text: ENGLISH, audioSecs: 12 }], { language: 'en' })
  const lines = srtLines(srt)
  assert.ok(lines.length > 1, '长英文应该换成多行')

  for (const line of lines) {
    assert.ok([...line].length <= 42, `英文行超过 42 字符：${line}`)
  }
  // 把所有字幕行接回去，必须还是原来的词序；mid-word 切断会在这里露馅
  assert.equal(lines.join(' ').replace(/\s+/g, ' ').trim(), ENGLISH)
})

test('英文 ASS 同样按单词换行，并使用拉丁字体', () => {
  const ass = buildAss([{ text: ENGLISH, audioSecs: 12 }], { width: 1920, height: 1080, language: 'en' })
  const dialogues = [...ass.matchAll(/^Dialogue: 0,[^,]+,([^,]+),Default,,0,0,0,,(.*)$/gm)]
  assert.ok(dialogues.length >= 1)
  const rendered = dialogues.flatMap(row => row[2].split('\\N'))
  for (const line of rendered) {
    assert.ok([...line].length <= 42, `英文 ASS 行超过 42 字符：${line}`)
  }
  assert.equal(rendered.join(' ').replace(/\s+/g, ' ').trim(), ENGLISH)
  assert.match(ass, /Style: Default,DejaVu Sans,/)
})

test('英文竖屏 ASS 行宽收窄，避免横向溢出', () => {
  const ass = buildAss([{ text: ENGLISH, audioSecs: 12 }], { width: 1080, height: 1920, language: 'en' })
  const rendered = [...ass.matchAll(/^Dialogue: 0,[^,]+,([^,]+),Default,,0,0,0,,(.*)$/gm)]
    .flatMap(row => row[2].split('\\N'))
  for (const line of rendered) {
    assert.ok([...line].length <= 30, `竖屏英文行超过 30 字符：${line}`)
  }
})

test('英文小数和缩写不按句号误切', () => {
  const text = 'It grew 3.5 times. The U.S. economy changed.'
  const srt = buildSrt([{ text, audioSecs: 6 }], { language: 'en' })
  const lines = srtLines(srt)
  assert.equal(lines.join(' ').replace(/\s+/g, ' ').trim(), text)
})

test('中文 SRT 仍按 17 个汉字一行', () => {
  const srt = buildSrt([{ text: '第一句。第二句。', audioSecs: 4 }], { language: 'zh' })
  assert.match(srt, /第一句。/)
  assert.match(srt, /第二句。/)
})

test('中文硬切不拆拉丁词：AI 不会被劈成 A / I', () => {
  const text = '同年，阿里宣布未来三年投入 3800 亿元建设云和 AI 基础设施。'
  const srt = buildSrt([{ text, audioSecs: 8 }], { width: 1920, height: 1080, language: 'zh' })
  const lines = srtLines(srt)
  assert.ok(lines.some(line => line.includes('AI')), `AI 被拆开了：${JSON.stringify(lines)}`)
  assert.equal(lines.join(''), text)
})

test('中文硬切不把句末标点单独留在下一行', () => {
  const text = '也就是 2026 年 7 月到 9 月这一个季度。'
  const srt = buildSrt([{ text, audioSecs: 8 }], { width: 1920, height: 1080, language: 'zh' })
  const lines = srtLines(srt)
  for (const line of lines) {
    assert.ok(!/^[。！？…，、；：）】》」』”’]/.test(line), `行首只剩标点：${line}`)
  }
  assert.equal(lines.join(''), text)
})

test('过短的字幕 cue 并入前一条，避免闪字', () => {
  const cues = layoutCues([{
    audioSecs: 5,
    shots: [
      { text: '前半句。', start: 0, end: 4.4 },
      { text: '尾句。', start: 4.4, end: 4.6 },
    ],
  }], 24, { language: 'zh' })
  assert.equal(cues.length, 1)
  assert.equal(cues[0].text, '前半句。尾句。')
  assert.ok(Math.abs(cues[0].end - 4.6) < 1e-6, `end=${cues[0].end}`)
})
