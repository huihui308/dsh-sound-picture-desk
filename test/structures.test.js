import test from 'node:test'
import assert from 'node:assert/strict'
import { STRUCTURES, normalizeStructuredOutline, structureList, structureOf } from '../src/structures.js'

const chapters = (n, seconds = 90, title = i => `第 ${i + 1} 步`) => Array.from({ length: n }, (_, i) => ({
  title: title(i),
  seconds,
  beats: ['具体事实一', '具体事实二'],
}))

test('structureOf：未知 id 落回 entireHistory', () => {
  assert.equal(structureOf('nope').id, 'entireHistory')
  assert.equal(structureOf(undefined).id, 'entireHistory')
})

test('structureList：历史长解说结构都暴露（含公司编年）', () => {
  assert.deepEqual(structureList().map(row => row.id), ['entireHistory', 'ordeal', 'dailyLife', 'thesis', 'companyHistory', 'povLadder'])
})

test('公司编年：正片不设悬念，但大纲必须给冷开场', () => {
  const shape = structureOf('companyHistory')
  assert.equal(shape.label, '公司编年')
  // 2026-12-06：公司编年曾经明确禁止冷开场，导致成片前 30 秒平铺直叙；现在必填
  assert.ok(shape.outlineSystem('zh').includes('"coldOpen"'))
  assert.ok(shape.outlineSystem('zh').includes('冷开场（coldOpen，必填）'))
  assert.ok(!shape.outlineSystem('zh').includes('不要冷开场'))
  assert.ok(shape.outlineSystem('en').includes('The ENTIRE History of'))
  assert.ok(!shape.chapterSystem('zh').includes('留扣子'))
  assert.ok(shape.outlineSystem('zh').includes('不设悬念'))
  assert.ok(shape.chapterSystem('zh').includes('公司编年'))
})

test('所有结构都给冷开场：五种结构的 system prompt 都含必填说明', () => {
  for (const id of ['entireHistory', 'ordeal', 'dailyLife', 'thesis', 'companyHistory', 'povLadder']) {
    const system = structureOf(id).outlineSystem('zh')
    assert.ok(system.includes('冷开场（coldOpen，必填）'), `${id} 缺冷开场要求`)
    assert.ok(system.includes('分钟讲完'), `${id} 缺标题公式`)
  }
})

test('normalizeStructuredOutline：英文章节名保留到 60 字，不被 40 字截断', () => {
  const title = '2007–2009: Hong Kong Listing, Double 11 and Alibaba Cloud'
  const outline = normalizeStructuredOutline({
    title: 'Alibaba',
    chapters: [{ title, seconds: 90, beats: ['a'] }, ...chapters(9)],
  }, { structure: 'entireHistory', minutes: 16, language: 'en' })
  assert.equal(outline.chapters[0].title, title)
})

test('normalizeStructuredOutline：漏冷开场时给出警告而不是静默', () => {
  const outline = normalizeStructuredOutline({ title: '阿里巴巴的整个历史，16 分钟讲完', chapters: chapters(10) }, { structure: 'companyHistory', minutes: 16 })
  assert.equal(outline.coldOpen, null)
  assert.ok(outline.warnings.some(row => row.includes('没有冷开场')))
  assert.ok(!outline.warnings.some(row => row.includes('标题不是平台公式')))
})

test('normalizeStructuredOutline：entireHistory 保留章数并按目标重分配秒数', () => {
  const outline = normalizeStructuredOutline({ title: '日本史', chapters: chapters(10) }, { structure: 'entireHistory', minutes: 10 })
  assert.equal(outline.structure, 'entireHistory')
  assert.equal(outline.chapters.length, 10)
  const total = outline.chapters.reduce((sum, row) => sum + row.seconds, 0)
  assert.ok(Math.abs(total - 600) <= 20, `总秒数应接近 600，实际 ${total}`)
})

test('normalizeStructuredOutline：ordeal 用 6–10 章、60–120 秒的区间', () => {
  const outline = normalizeStructuredOutline({ title: '牢里', chapters: chapters(6, 30) }, { structure: 'ordeal', minutes: 10 })
  assert.equal(outline.structure, 'ordeal')
  assert.ok(outline.chapters.every(row => row.seconds >= 60 && row.seconds <= 120))
})

test('normalizeStructuredOutline：解析冷开场，秒数夹在 20–30 秒', () => {
  const outline = normalizeStructuredOutline({
    title: '日本史',
    coldOpen: { title: '开场', seconds: 25, beats: ['一个反常识结论', '一个具体数字'] },
    chapters: chapters(8),
  }, { structure: 'entireHistory', minutes: 10 })
  assert.equal(outline.coldOpen.title, '开场')
  assert.equal(outline.coldOpen.seconds, 25)
  assert.deepEqual(outline.coldOpen.beats, ['一个反常识结论', '一个具体数字'])

  const short = normalizeStructuredOutline({ coldOpen: { seconds: 5, beats: ['a'] }, chapters: chapters(8) }, { structure: 'entireHistory', minutes: 10 })
  assert.equal(short.coldOpen.seconds, 20)
  const long = normalizeStructuredOutline({ coldOpen: { seconds: 99, beats: ['a'] }, chapters: chapters(8) }, { structure: 'entireHistory', minutes: 10 })
  assert.equal(long.coldOpen.seconds, 30)
})

test('normalizeStructuredOutline：冷开场不计入正片目标，只加在前面', () => {
  const outline = normalizeStructuredOutline({
    coldOpen: { seconds: 25, beats: ['a'] },
    chapters: chapters(8),
  }, { structure: 'entireHistory', minutes: 10 })
  const total = outline.chapters.reduce((sum, row) => sum + row.seconds, 0) + outline.coldOpen.seconds
  assert.ok(Math.abs(total - 600) <= 20, `冷开场 + 正片应接近 600 秒，实际 ${total}`)
})

test('normalizeStructuredOutline：没有冷开场时保持 null，老项目不受影响', () => {
  const outline = normalizeStructuredOutline({ chapters: chapters(8) }, { structure: 'entireHistory', minutes: 10 })
  assert.equal(outline.coldOpen, null)
})

test('normalizeStructuredOutline：章太少按结构报错', () => {
  assert.throws(
    () => normalizeStructuredOutline({ chapters: chapters(5) }, { structure: 'ordeal', minutes: 10 }),
    /至少要 6 章/,
  )
})

test('normalizeStructuredOutline：ordeal 给年代标题和缺少「你」的提醒', () => {
  const outline = normalizeStructuredOutline({
    title: '流程',
    chapters: chapters(6, 90, i => (i === 0 ? '公元 1600 年' : `第 ${i + 1} 步`)),
  }, { structure: 'ordeal', minutes: 10 })
  assert.ok(outline.warnings.some(text => text.includes('年代标题')))
  assert.ok(outline.warnings.some(text => text.includes('你')))
})

test('normalizeStructuredOutline：总时长偏离目标给提醒', () => {
  const outline = normalizeStructuredOutline({ chapters: chapters(6, 45) }, { structure: 'entireHistory', minutes: 30 })
  assert.ok(outline.warnings.some(text => text.includes('25%')))
})

test('结构 prompt：entireHistory 英文提示、ordeal 第二人称提示', () => {
  assert.match(STRUCTURES.entireHistory.outlineSystem('en'), /全英文/)
  assert.match(STRUCTURES.ordeal.outlineSystem('zh'), /第二人称/)
  assert.match(STRUCTURES.ordeal.chapterSystem('zh'), /你/)
})

test('日期结构：dailyLife / thesis / povLadder 的章数与 prompt', () => {
  assert.ok(STRUCTURES.dailyLife.outlineSystem('zh').includes('日常史'))
  assert.ok(STRUCTURES.thesis.outlineSystem('zh').includes('论点'))
  assert.ok(STRUCTURES.povLadder.outlineSystem('zh').includes('POV 阶梯'))
  const daily = normalizeStructuredOutline({ chapters: chapters(6) }, { structure: 'dailyLife', minutes: 12 })
  assert.equal(daily.structure, 'dailyLife')
  const thesis = normalizeStructuredOutline({ chapters: chapters(7) }, { structure: 'thesis', minutes: 14 })
  assert.equal(thesis.structure, 'thesis')
  const ladder = normalizeStructuredOutline({ motif: '半空的自动售货机', chapters: chapters(8) }, { structure: 'povLadder', minutes: 16 })
  assert.equal(ladder.structure, 'povLadder')
  assert.equal(ladder.motif, '半空的自动售货机')
  assert.ok(!ladder.warnings.some(text => text.includes('贯穿意象')))
})

test('povLadder：缺 motif 给提醒；章节 prompt 会带上 motif', () => {
  const outline = normalizeStructuredOutline({ chapters: chapters(8) }, { structure: 'povLadder', minutes: 16 })
  assert.ok(outline.warnings.some(text => text.includes('贯穿意象')))
  assert.match(STRUCTURES.povLadder.chapterSystem('zh', { motif: '半空的自动售货机' }), /半空的自动售货机/)
})
