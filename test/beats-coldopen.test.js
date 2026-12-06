// 2026-12-06 的两处结构改动：
//   1. 一句一图 → 一句一拍：长句按逗号/分号切成 3–5 秒的拍，图数跟得上节奏
//   2. 公司编年不再禁止冷开场；漏了冷开场要能补写，而不是静默平铺直叙
import test from 'node:test'
import assert from 'node:assert/strict'
import { splitBeats } from '../src/sentences.js'
import {
  buildColdOpenRepairPrompt,
  buildColdOpenRepairSystem,
  normalizeColdOpen,
  normalizeStructuredOutline,
  titleFollowsFormula,
} from '../src/structures.js'

test('splitBeats：一句一镜时短句不被拆，句末标点跟着句子走', () => {
  assert.deepEqual(splitBeats('他走了。她来了。'), ['他走了。', '她来了。'])
})

test('splitBeats：长句按逗号切成 3–5 秒的拍，读起来还是同一句话', () => {
  const text = '1999 年 6 月，杭州湖畔花园，18 个人凑了 50 万元，注册了一家没人看好的公司。'
  const beats = splitBeats(text)
  assert.ok(beats.length >= 2 && beats.length <= 4, `切成了 ${beats.length} 拍`)
  // 切点处的空格会被吃掉，汉字内容必须一字不差
  assert.equal(beats.join('').replace(/\s+/g, ''), text.replace(/\s+/g, ''))
  // 短块并回相邻块时允许超出上限一点（≤ 上限 + 最短块），但不会无限长
  assert.ok(beats.every(beat => beat.length <= 32), JSON.stringify(beats))
})

test('splitBeats：千分位不当逗号切，也不把数字切开', () => {
  const beats = splitBeats('那笔罚款是 182.28 亿元，相当于 2019 年销售额的 4%。')
  assert.ok(beats.every(beat => !/[0-9]\.$/.test(beat)), JSON.stringify(beats))
  assert.equal(beats.join(''), '那笔罚款是 182.28 亿元，相当于 2019 年销售额的 4%。')
})

test('splitBeats：英文按词数封顶，且不拆掉句号', () => {
  const text = 'In June 1999, in an apartment in Hangzhou, eighteen people pooled 500,000 yuan to start a company nobody believed in.'
  const beats = splitBeats(text, { language: 'en' })
  assert.ok(beats.length >= 2, JSON.stringify(beats))
  assert.equal(beats.join(' '), text)
  assert.ok(beats.every(beat => beat.split(/\s+/).filter(Boolean).length <= 13), JSON.stringify(beats))
})

test('normalizeColdOpen：接受 20–30 秒，超出就夹回区间', () => {
  const cold = normalizeColdOpen({ coldOpen: { title: '一张罚单', seconds: 60, beats: ['182.28 亿', '阿里认罚'] } })
  assert.equal(cold.seconds, 30)
  assert.equal(cold.beats.length, 2)
  assert.equal(normalizeColdOpen(null), null)
})

test('titleFollowsFormula：认「X 的整个历史，N 分钟讲完」与英文公式', () => {
  assert.equal(titleFollowsFormula('阿里巴巴的整个历史，16 分钟讲完'), true)
  assert.equal(titleFollowsFormula('The ENTIRE History of Alibaba in 16 Minutes', 'en'), true)
  assert.equal(titleFollowsFormula('阿里巴巴 1999-2026'), false)
})

test('normalizeStructuredOutline：漏冷开场时前置一条可操作的警告', () => {
  const outline = normalizeStructuredOutline({
    title: '阿里巴巴 1999-2026',
    chapters: Array.from({ length: 10 }, (_, i) => ({ title: `第 ${i + 1} 章`, seconds: 90, beats: ['事实一', '事实二'] })),
  }, { structure: 'companyHistory', minutes: 16 })
  assert.equal(outline.coldOpen, null)
  assert.match(outline.warnings[0], /没有冷开场/)
  assert.ok(outline.warnings.some(row => row.includes('标题不是平台公式')))
})

test('冷开场补写 prompt：带进已有章节，让模型只补钩子不重写大纲', () => {
  const outline = normalizeStructuredOutline({
    title: '阿里巴巴 1999-2026',
    chapters: Array.from({ length: 10 }, (_, i) => ({
      title: i === 0 ? '湖畔花园' : `第 ${i + 1} 章`,
      seconds: 90,
      beats: i === 0 ? ['18 个人', '50 万元'] : ['事实一', '事实二'],
    })),
  }, { structure: 'companyHistory', minutes: 16 })
  const prompt = buildColdOpenRepairPrompt({ outline, topic: '阿里巴巴' })
  assert.match(prompt, /湖畔花园/)
  assert.match(prompt, /18 个人/)
  assert.match(buildColdOpenRepairSystem('zh'), /coldOpen/)
  assert.match(buildColdOpenRepairSystem('en'), /coldOpen/)
})
