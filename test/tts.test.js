import test from 'node:test'
import assert from 'node:assert/strict'
import { TTS_PRESETS, voicesFor, MINIMAX_VOICES, normalizeChineseSpeech } from '../src/tts.js'

test('TTS 预设里有 MiniMax 官方，且带 provider 标记', () => {
  const mm = TTS_PRESETS.find(row => row.id === 'minimax')
  assert.ok(mm, '应该有一个 minimax 预设')
  assert.equal(mm.provider, 'minimax')
  assert.match(mm.endpoint, /minimax/)
})

test('声线按服务商切换，两套 id 不混用', () => {
  const mm = voicesFor('minimax').map(row => row.id)
  const mimo = voicesFor('mimo').map(row => row.id)
  assert.ok(mm.includes('presenter_male'))
  assert.ok(mm.includes('audiobook_male_1'))
  assert.ok(mimo.includes('白桦'))
  // 两套没有交集，拿错会直接 400
  assert.equal(mm.filter(id => mimo.includes(id)).length, 0)
})

test('英文 MiniMax 声线：官方 ID，与中文列表分开', () => {
  const en = voicesFor('minimax', 'en').map(row => row.id)
  assert.ok(en.includes('English_expressive_narrator'))
  assert.ok(en.includes('English_Trustworth_Man'))
  assert.ok(en.includes('English_CalmWoman'))
  assert.ok(!en.includes('presenter_male'))
  const zh = voicesFor('minimax', 'zh').map(row => row.id)
  assert.ok(!zh.includes('English_expressive_narrator'))
})

test('未知服务商回落到 MiMo 那套', () => {
  assert.deepEqual(voicesFor('nope').map(r => r.id), voicesFor('mimo').map(r => r.id))
  assert.ok(MINIMAX_VOICES.length >= 6)
})

test('中文年份逐位读，不念千/百/万', () => {
  assert.equal(normalizeChineseSpeech('1999 年，18 个人'), '一九九九年，18 个人')
  assert.equal(normalizeChineseSpeech('2026 年 11 月 19 日'), '二零二六年 11 月 19 日')
  assert.equal(normalizeChineseSpeech('2000 年下半年'), '二零零零年下半年')
  assert.equal(normalizeChineseSpeech('1990 年代'), '一九九零年代')
  assert.equal(normalizeChineseSpeech('2027 财年'), '二零二七财年')
})

test('年份范围两个端点都逐位读', () => {
  assert.equal(
    normalizeChineseSpeech('从 1999 到 2026，营收 2715.19 亿元'),
    '从 一九九九到二零二六，营收 2715.19 亿元',
  )
})

test('B2B / C2C / O2O 的 2 念 to', () => {
  assert.equal(normalizeChineseSpeech('B2B 和 C2C，还有 O2O'), 'B to B 和 C to C，还有 O to O')
})

test('非年份数字不动，金额仍按正常数字读', () => {
  const text = '罚款 182.28 亿元，2019 年中国境内销售额 4557.12 亿元的 4%'
  assert.equal(normalizeChineseSpeech(text), '罚款 182.28 亿元，二零一九年中国境内销售额 4557.12 亿元的 4%')
})
