import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SEGMENT_TAIL, XFADE_PRESETS, buildAss, buildConcatArgs, buildSrt, cueMaxChars, escapeAssText, fadeConcatArgs, fadeEncoderGuard, layoutCues, segmentSpan, shotConcatArgs, wrapCue,
} from '../src/render.js'
import { markHardwareBroken, resetHardwareBroken } from '../src/encoders.js'

const FPS = 30

function srtSeconds(stamp) {
  const m = /^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/.exec(stamp)
  assert.ok(m, '非法 SRT 时间码：' + stamp)
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000
}

function assSeconds(stamp) {
  const m = /^(\d+):(\d{2}):(\d{2})\.(\d{2})$/.exec(stamp)
  assert.ok(m, '非法 ASS 时间码：' + stamp)
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 100
}

test('segmentSpan 量化到 30fps 帧栅格', () => {
  assert.equal(SEGMENT_TAIL, 0.25)
  for (const audio of [0, 0.5, 0.8, 1, 1.0333, 2.37, 5]) {
    const raw = Math.max(0.8, audio) + SEGMENT_TAIL
    const expected = Math.max(2, Math.round(raw * FPS)) / FPS
    const span = segmentSpan(audio)
    // 返回值必须正好落在整帧上（容差只留给浮点），否则 -t 编出的帧数会和它错开
    assert.ok(Math.abs(span * FPS - Math.round(span * FPS)) < 1e-9, 'span 不是整帧：' + span)
    assert.ok(Math.abs(span - expected) < 1e-9, audio + 's 的段长不对：' + span)
  }
  // 1.0s 旁白：raw=1.25s，38 帧 = 1.2667s；不能再按 1.25s 编
  assert.equal(Math.round(segmentSpan(1) * FPS), 38)
  assert.ok(Math.abs(segmentSpan(1) - 38 / FPS) < 1e-9)
})

test('layoutCues/buildSrt/buildAss 时间轴 = 量化 span 累加 - overlap + offset', () => {
  const segments = [
    { text: '第一句。第二句。', audioSecs: 1 },
    { text: '第三句。', audioSecs: 0.5 },
  ]
  const spans = segments.map(row => segmentSpan(row.audioSecs))
  const overlap = 0.4
  const offset = 3
  const expectedEnd = offset + spans[0] + spans[1] - overlap

  const cues = layoutCues(segments, 17, { overlap, offset })
  assert.equal(cues.length, 3)
  assert.ok(Math.abs(cues[0].start - offset) < 1e-9)
  // 第一段的 cue 铺满该段的量化 span；第二段起点只比它早 overlap（转场重叠）
  assert.ok(Math.abs(cues[1].end - (offset + spans[0])) < 1e-9)
  assert.ok(Math.abs(cues[2].start - (offset + spans[0] - overlap)) < 1e-9)
  assert.ok(Math.abs(cues.at(-1).end - expectedEnd) < 1e-9)
  for (const cue of cues) assert.ok(cue.end > cue.start)

  // SRT 只有毫秒精度，误差上限 1ms（+半帧量化本身已算进 span）
  const srt = buildSrt(segments, { overlap, offset })
  const srtStamps = [...srt.matchAll(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/g)]
  assert.equal(srtStamps.length, 3)
  assert.equal(srtSeconds(srtStamps[0][1]), offset)
  assert.ok(Math.abs(srtSeconds(srtStamps.at(-1)[2]) - expectedEnd) <= 0.0015)

  // ASS 只有厘秒精度，误差上限 10ms
  const ass = buildAss(segments, { width: 1080, height: 1920, overlap, offset })
  const assStamps = [...ass.matchAll(/Dialogue: 0,(\d+:\d{2}:\d{2}\.\d{2}),(\d+:\d{2}:\d{2}\.\d{2}),/g)]
  assert.equal(assStamps.length, 3)
  assert.ok(Math.abs(assSeconds(assStamps.at(-1)[2]) - expectedEnd) <= 0.01)
  assert.match(ass, /PlayResX: 1080/)
  assert.match(ass, /PlayResY: 1920/)
})

test('英文字幕：U.S. 缩写不拆成两条 cue', () => {
  const srt = buildSrt([{ text: 'The U.S. economy changed.', audioSecs: 6 }], { language: 'en' })
  assert.equal((srt.match(/-->/g) ?? []).length, 1, srt)
})

test('一句一镜的中文长句在 ASS 里按行宽硬切，不会横向溢出', () => {
  const text = '我们需要认真思考这个问题因为它关系到每一个人的未来'
  const ass = buildAss([{
    audioSecs: 8,
    shots: [{ text, start: 0, end: 8 }],
  }], { width: 1080, height: 1920, language: 'zh' })
  const rendered = [...ass.matchAll(/^Dialogue: 0,[^,]+,([^,]+),Default,,0,0,0,,(.*)$/gm)]
    .flatMap(row => row[2].split('\\N'))
  assert.ok(rendered.length > 1, '长句应折成多行')
  for (const line of rendered) assert.ok([...line].length <= 17, `字幕行超过 17 字：${line}`)
  assert.equal(rendered.join(''), text)
})

test('一句一镜：有 shots 时字幕直接用句界，不再按字数比例切', () => {
  const segments = [{
    text: '第一句。第二句更长一些。',
    audioSecs: 4,
    shots: [
      { text: '第一句。', start: 0, end: 1.5 },
      { text: '第二句更长一些。', start: 1.5, end: 4 },
    ],
  }]
  const cues = layoutCues(segments, 17, { offset: 2 })
  assert.equal(cues.length, 2)
  assert.ok(Math.abs(cues[0].start - 2) < 1e-9)
  assert.ok(Math.abs(cues[0].end - 3.5) < 1e-9)
  assert.ok(Math.abs(cues[1].start - 3.5) < 1e-9)
  assert.ok(Math.abs(cues[1].end - 6) < 1e-9)
  const srt = buildSrt(segments, { offset: 2 })
  assert.match(srt, /第一句。\n\n2\n00:00:03,500 --> 00:00:06,000\n第二句更长一些。/)
})

test('XFADE_PRESETS 只收 xfade 支持的说书转场', () => {
  assert.ok(XFADE_PRESETS instanceof Set)
  for (const id of ['fade', 'fadeblack', 'dissolve', 'wipeleft', 'wiperight', 'circleopen', 'circleclose', 'smoothleft']) {
    assert.ok(XFADE_PRESETS.has(id), id)
  }
  assert.equal(XFADE_PRESETS.has('none'), false)
  assert.equal(XFADE_PRESETS.has('随机'), false)
})

test('concatShots：正常走 -c copy，硬件降级后改用重编码拼接', () => {
  const listFile = '/tmp/concat.txt'
  const out = '/tmp/out.mp4'

  const copyArgs = buildConcatArgs(listFile, out, { hardwareBroken: false })
  assert.equal(copyArgs[copyArgs.indexOf('-c') + 1], 'copy')
  assert.equal(copyArgs.includes('-c:v'), false)
  assert.ok(copyArgs.includes('-c:a') === false)
  assert.equal(copyArgs.at(-1), out)

  const reArgs = buildConcatArgs(listFile, out, { hardwareBroken: true })
  assert.ok(reArgs.includes('-c:v'), '降级后应指定视频编码器')
  assert.equal(reArgs[reArgs.indexOf('-c:a') + 1], 'aac')
  // 不能同时出现 -c copy，否则混合编码流根本不会重编码
  assert.equal(reArgs.some((part, index) => part === '-c' && reArgs[index + 1] === 'copy'), false)

  // 不注入参数时读全局状态：本轮标记过硬件失败就重编码
  markHardwareBroken('test: 模拟并行渲染硬件失败')
  const autoArgs = buildConcatArgs(listFile, out)
  assert.ok(autoArgs.includes('-c:v'))
})

test('concatShots：本轮降级过（forceReencode）不靠全局 TTL 也强制重编码', () => {
  const listFile = '/tmp/concat.txt'
  const out = '/tmp/out.mp4'
  // 模拟长渲染中途 30 分钟 TTL 过期：全局标记已经回到「硬件可用」，但这一版镜头确实混过编码器
  resetHardwareBroken()
  const forced = shotConcatArgs(listFile, out, { forceReencode: true })
  assert.ok(forced.includes('-c:v'), '本轮降级过必须重编码，不能 -c copy 混合编码流')
  assert.equal(forced.some((part, index) => part === '-c' && forced[index + 1] === 'copy'), false)
  assert.equal(forced[forced.indexOf('-c:a') + 1], 'aac')

  // 没降级过就维持原来的直接 copy（不重编码）
  const copy = shotConcatArgs(listFile, out, { forceReencode: false })
  assert.equal(copy[copy.indexOf('-c') + 1], 'copy')
  assert.equal(copy.includes('-c:v'), false)
  resetHardwareBroken()
})

test('fadeEncoderGuard：中途编码器变化或降级都记为 mixed', () => {
  let current = ['-c:v', 'h264_nvenc', '-preset', 'p6', '-cq', '19']
  const guard = fadeEncoderGuard(current, () => current)
  assert.equal(guard.mixed, false)
  assert.deepEqual(guard.checkpoint(), current)
  assert.equal(guard.mixed, false, '编码器没变就不该重编码')

  // 另一个项目把硬件标坏 / 本次渲染跨过 30 分钟 TTL：实际参数已换成 CPU
  current = ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18']
  assert.deepEqual(guard.checkpoint(), current)
  assert.equal(guard.mixed, true)
  assert.deepEqual(guard.args(), current, '后续切片应改用新参数')

  // 只剩最后一片时发生降级：没有后续 checkpoint 也要记下来
  const fallback = fadeEncoderGuard(current, () => current)
  fallback.markFallback()
  assert.equal(fallback.mixed, true)
})

test('fadeConcatArgs：整批同编码器才 copy，混过编码器必须重编码', () => {
  const listFile = '/tmp/fade/concat.txt'
  const out = '/tmp/out.mp4'
  const copy = fadeConcatArgs(listFile, out, { withAudio: true })
  assert.equal(copy[copy.indexOf('-c') + 1], 'copy')
  assert.equal(copy[copy.indexOf('-c:a') + 1], 'copy')
  assert.equal(copy.includes('-c:v'), false)
  assert.equal(copy.at(-1), out)

  const re = fadeConcatArgs(listFile, out, {
    withAudio: true,
    reencode: true,
    encoder: ['-c:v', 'libx264', '-preset', 'medium', '-crf', '18'],
  })
  assert.ok(re.includes('-c:v'))
  assert.equal(re[re.indexOf('-c:a') + 1], 'aac')
  // 不能同时出现 -c copy，否则混合编码流根本不会重编码
  assert.equal(re.some((part, index) => part === '-c' && re[index + 1] === 'copy'), false)

  // 没音轨的片子不能强塞 aac
  const silent = fadeConcatArgs(listFile, out, { withAudio: false, reencode: true, encoder: ['-c:v', 'libx264'] })
  assert.ok(silent.includes('-an'))
  assert.equal(silent.includes('-c:a'), false)
})

test('ASS 字幕转义：花括号和反斜杠不会被 libass 吞掉', () => {
  const text = '集合 {1,2,3} 与模板 \\N 和 C:\\tmp'
  assert.equal(escapeAssText(text), '集合 ｛1,2,3｝ 与模板 ＼N 和 C:＼tmp')

  const ass = buildAss([{ text, audioSecs: 4 }], { width: 1920, height: 1080 })
  const line = ass.split('\n').find(row => row.startsWith('Dialogue: 0,'))
  assert.ok(line, '没有 Dialogue 行')
  const rendered = line.split(',,0,0,0,,').pop()
  // 只保留我们加的 \N 换行，正文里不能再出现会被 libass 解释的花括号/反斜杠
  assert.equal(rendered.split('\\N').every(part => !/[{}]/.test(part) && !part.includes('\\')), true)
  assert.match(rendered, /｛1,2,3｝/)
  assert.match(rendered, /＼N/)
})

test('横屏中文 24 字一行，长句拆成多条且每条最多两行', () => {
  const text = '洛阳城里，一个抄书的年轻人把笔一扔，说大丈夫该去边塞立功，抄这玩意儿干什么。他叫班超。那是东汉明帝年间，北匈奴还卡着西域的商道。'
  assert.equal(cueMaxChars(1920, 1080, 'zh'), 24)
  assert.equal(cueMaxChars(1080, 1920, 'zh'), 17)

  const cues = layoutCues([{ text, audioSecs: 12, shots: [{ text, start: 0, end: 12 }] }], 24)
  assert.ok(cues.length >= 2, '超过两行容量的句子应该拆成多条')
  assert.equal(cues.map(cue => cue.text).join(''), text)
  for (const cue of cues) {
    const lines = wrapCue(cue.text, 24, 'zh').split('\n')
    assert.ok(lines.length <= 2, `单条字幕超过 2 行：${lines.join(' / ')}`)
    for (const line of lines) assert.ok([...line].length <= 24, `行超过 24 字：${line}`)
  }
})

test('横屏 ASS 描边至少 4px、阴影至少 1px', () => {
  const ass = buildAss([{ text: '测试字幕。', audioSecs: 2 }], { width: 1920, height: 1080 })
  const style = ass.split('\n').find(line => line.startsWith('Style: Default'))
  assert.ok(style, '没有 Style 行')
  const fields = style.split(',')
  assert.ok(Number(fields[16]) >= 4, `Outline=${fields[16]}`)
  assert.ok(Number(fields[17]) >= 1, `Shadow=${fields[17]}`)
})
