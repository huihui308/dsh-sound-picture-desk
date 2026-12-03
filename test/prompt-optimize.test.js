// 分镜图提示词的结构回归：字段预算、画幅、兜底、跨批上下文、质检。
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SENTENCE_PROMPT_MAX,
  SENTENCE_SHOT_SYSTEM,
  STRUCTURED_SENTENCE_PROMPT,
  auditSentencePrompt,
  buildSentenceBatchPrompt,
  buildSentenceShotSystem,
  compactDesc,
  composeSentencePrompt,
  fallbackSentencePrompt,
  framingPhrase,
  normalizeFraming,
  parseSentencePrompt,
  sentencePromptRepairIssues,
} from '../src/shots.js'
import { shouldAttachCharacter } from '../src/images.js'

const FULL = {
  frame: '全'.repeat(120),
  subject: '主'.repeat(300),
  environment: '环'.repeat(130),
  foreground: '前'.repeat(70),
  light: '光'.repeat(120),
}

test('五个字段都写满时也不超过总预算，Light 不会被截掉', () => {
  const out = composeSentencePrompt(FULL)
  assert.ok(out.length <= SENTENCE_PROMPT_MAX, `长度 ${out.length} 超过 ${SENTENCE_PROMPT_MAX}`)
  for (const label of ['Frame:', 'Subject:', 'Environment:', 'Foreground:', 'Light:']) {
    assert.match(out, new RegExp(label))
  }
  assert.ok(SENTENCE_PROMPT_MAX >= 780, '总预算要装得下五个字段')
})

test('parseSentencePrompt 能把拼好的提示词拆回五个字段', () => {
  const raw = {
    frame: '中景，机位平视，主体占画面三分之一',
    subject: '班超握住刀柄',
    environment: '昏暗土屋，土墙、木柱',
    foreground: '木柱压住两侧',
    light: '窗洞日光从左侧射入，暖白',
  }
  const parsed = parseSentencePrompt(composeSentencePrompt(raw))
  assert.deepEqual(parsed, raw)
  assert.deepEqual(parseSentencePrompt('一个普通句子'), {})
})

test('漏句兜底借相邻镜的骨架补成结构化提示词，而不是只有旁白原句', () => {
  const out = fallbackSentencePrompt('他放下酒碗。', '整段画面', {
    frame: '中景，机位齐胸，主体占画面三分之一',
    environment: '帐中，案上有刀鞘',
    light: '火光从右侧照来，暖黄',
  })
  assert.match(out, /^Frame: 中景/)
  assert.match(out, /Subject: 他放下酒碗。/)
  assert.match(out, /Environment: 帐中/)
  assert.match(out, /Light: 火光/)
  // 没有相邻镜可借时仍保留旧行为，避免凭空编场景
  assert.equal(fallbackSentencePrompt('他放下酒碗。'), '他放下酒碗。')
})

test('compactDesc 把长篇设定压成可注入的短卡，不切在词中间', () => {
  const long = '四十岁上下的中原男子，瘦长脸、短硬络腮胡，黑帻束发，靛青长袍外披赭褐短襦，腰佩环首刀，眼神沉稳'
  const out = compactDesc(long, 30)
  assert.ok(out.length <= 30, `长度 ${out.length}`)
  assert.doesNotMatch(out, /[，。；、\s]$/)
  assert.equal(compactDesc('短设定', 30), '短设定')
})

test('auditSentencePrompt 能发现缺字段、缺景别、模糊数量和否定句', () => {
  assert.deepEqual(auditSentencePrompt({
    frame: '中景，机位平视，主体占画面三分之一',
    subject: '班超握住刀柄',
    environment: '昏暗土屋',
    light: '窗洞日光从左侧射入',
  }), [])

  assert.ok(auditSentencePrompt({ subject: '一个人站着' }).includes('missing-frame'))
  assert.ok(auditSentencePrompt({ frame: '画面', subject: '一个人', environment: '街', light: '日光' }).includes('missing-shot-size'))
  assert.ok(auditSentencePrompt({ frame: '中景', subject: '许多士兵', environment: '街', light: '日光' }).includes('vague-quantity'))
  assert.ok(auditSentencePrompt({ frame: '中景', subject: '没有士兵的街道', environment: '街', light: '日光' }).includes('negative-phrasing'))
  assert.ok(auditSentencePrompt({ frame: '中景', subject: '一个人', environment: '街' }).includes('missing-light'))
})

test('动作只有事件、没有可见几何时质检能报出来', () => {
  const base = { frame: '中景，50mm', environment: '抄书廊房', light: '窗光' }
  assert.ok(auditSentencePrompt({
    ...base,
    subject: '班超坐在案后，右手刚松开笔，笔正落向案上竹简，抬头直视前方',
  }).includes('action-not-visible'))

  // 有可见几何：张开的手、脱手悬空、笔尖、空隙
  assert.ok(!auditSentencePrompt({
    ...base,
    subject: '班超右手五指张开、掌心朝下、手中空无一物；一支毛笔脱手悬在案上方的半空，笔尖朝下，笔尖与竹简之间留出两指宽的空隙',
  }).includes('action-not-visible'))

  // 持续姿态不算瞬态动作
  assert.ok(!auditSentencePrompt({
    ...base,
    subject: '班超右手按刀而立，目光落在远处',
  }).includes('action-not-visible'))

  // 几何写在 Environment 里不能抵消 Subject 缺几何
  assert.ok(auditSentencePrompt({
    ...base,
    subject: '班超右手刚松开笔，笔正落向竹简',
    environment: '笔尖与竹简之间有空隙',
  }).includes('action-not-visible'))

  // 常见误伤：绑腿是名词、松开的麻绳是状态、压住/横在颈前已经是可见几何
  for (const subject of [
    '田虑小腿缠麻布绑腿，一手勒缰，上身前倾',
    '兜题腕上还留着松开的麻绳，扭头往院门走',
    '田虑单膝压住对方后腰、双手反拧对方右臂',
    '黎弇右手拔出环首短刀横在颈前',
  ]) {
    assert.ok(!auditSentencePrompt({ ...base, subject }).includes('action-not-visible'), subject)
  }
})

test('硬质检：纯旁白、缺字段、Subject 抄句子必须补切；Foreground 可缺', () => {
  assert.deepEqual(sentencePromptRepairIssues('一句旁白', '一句旁白'), ['plain-prompt'])
  assert.ok(sentencePromptRepairIssues(
    'Frame: 中景\nSubject: 班超\nEnvironment: 土屋',
    '旁白。',
  ).includes('missing-light'))
  assert.ok(sentencePromptRepairIssues(
    'Frame: 中景\nSubject: 旁白。\nEnvironment: 土屋\nLight: 窗光',
    '旁白。',
  ).includes('subject-copied'))
  assert.deepEqual(sentencePromptRepairIssues(
    'Frame: 中景\nSubject: 班超握住刀柄\nEnvironment: 土屋\nLight: 窗光',
    '旁白。',
  ), [])
})

test('跨批输入带上上一批最后几镜的构图摘要', () => {
  const msg = buildSentenceBatchPrompt(
    [{ text: 'A。', sentences: ['A。'] }],
    { previous: 'Frame: 全景，主体占画面五分之一\nSubject: 广场上只有三个人' },
  )
  assert.match(msg, /上一批最后/)
  assert.match(msg, /Frame: 全景/)
  assert.match(msg, /\[0\] A。/)
})

test('framingPhrase 按真实画幅给中文构图，而不是横竖二选一', () => {
  assert.equal(framingPhrase('wide 16:9 cinematic framing', false), '横屏 16:9 构图，主体居中，四周留出空间')
  assert.equal(framingPhrase('landscape 4:3 composition', false), '横屏 4:3 构图，主体居中，四周留出空间')
  assert.equal(framingPhrase('square 1:1 composition', false), '方形 1:1 构图，主体居中，四周留出空间')
  assert.equal(framingPhrase('vertical 9:16 composition', false), '竖屏 9:16 构图，主体偏中上')
  assert.equal(framingPhrase('vertical 9:16 composition', true), '竖屏 9:16 构图，主体偏中上，画面下部留给字幕')
})

test('一句一镜的系统提示按实际画幅和字幕开关改写', () => {
  const wide43 = buildSentenceShotSystem({ aspect: 'landscape 4:3 composition', burnSubtitles: false })
  assert.match(wide43, /横屏 4:3 构图/)
  assert.doesNotMatch(wide43, /横屏 16:9/)
  assert.doesNotMatch(wide43, /画面下部留给字幕/)

  const square = buildSentenceShotSystem({ aspect: 'square 1:1 composition' })
  assert.match(square, /方形 1:1 构图/)

  const verticalNoSub = buildSentenceShotSystem({ aspect: 'vertical 9:16 composition', burnSubtitles: false })
  assert.doesNotMatch(verticalNoSub, /画面下部留给字幕/)
})

test('系统提示补上镜头语言、主光结构、群像写法和现代物件约束', () => {
  assert.match(SENTENCE_SHOT_SYSTEM, /24–35mm/)
  assert.match(SENTENCE_SHOT_SYSTEM, /主光类型/)
  assert.match(SENTENCE_SHOT_SYSTEM, /群像/)
  assert.match(SENTENCE_SHOT_SYSTEM, /现代物件/)
})

test('normalizeFraming 用真实画幅替换模型抄来的竖屏措辞', () => {
  assert.equal(
    normalizeFraming('近景。竖屏构图，下方留白。', { aspect: 'square 1:1 composition' }),
    '近景。方形 1:1 构图，主体居中，四周留出空间。',
  )
  assert.equal(
    normalizeFraming('近景。竖屏构图，画面下部留给字幕。', { aspect: 'vertical 9:16 composition', burnSubtitles: false }),
    '近景。竖屏 9:16 构图，主体偏中上。',
  )
})

test('结构化提示词可以被识别，角色锁不会重复注入', () => {
  const structured = composeSentencePrompt({
    frame: '中景',
    subject: '班超握住刀柄',
    environment: '土屋',
    light: '窗光',
  })
  assert.equal(STRUCTURED_SENTENCE_PROMPT.test(structured), true)
  assert.equal(STRUCTURED_SENTENCE_PROMPT.test('测试画面 1-1'), false)
  assert.equal(shouldAttachCharacter(structured), false)
  assert.equal(shouldAttachCharacter('测试画面 1-1'), true)
})
