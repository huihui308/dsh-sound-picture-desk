import test from 'node:test'
import assert from 'node:assert/strict'
import {
  suggestField, normalizePatches, applyPatches, checkConflicts, reviseImagePrompt, EDITABLE_FIELDS,
} from '../src/promptRevise.js'

test('人话能定位到字段：太小→主体，太写实→风格，太暗→光', () => {
  assert.equal(suggestField('人太小了').field, 'subject')
  assert.equal(suggestField('画得太写实了，不够卡通').field, 'style')
  assert.equal(suggestField('太暗了看不清').field, 'lighting')
  assert.equal(suggestField('纸太多了有点夸张').field, 'subject')
  assert.equal(suggestField('坦克跑到水里了').field, 'subject')
})

test('认不出的意见返回 null，交给模型判断', () => {
  assert.equal(suggestField('再来一版'), null)
})

test('补丁收窄：丢掉非法字段、空替换、非风格字段缺 find 的', () => {
  const out = normalizePatches({
    patches: [
      { field: 'subject', find: 'hundreds of sheets', replace: 'about two dozen sheets' },
      { field: 'nonsense', find: 'a', replace: 'b' },
      { field: 'frame', find: 'x', replace: '' },
      { field: 'background', find: '', replace: 'a wall' },
      { field: 'style', find: '', replace: 'flatStory' },
    ],
    reason: '收数量',
    risk: '地面可能显空',
  })
  assert.equal(out.patches.length, 2)
  assert.deepEqual(out.patches.map(p => p.field), ['subject', 'style'])
  assert.equal(out.reason, '收数量')
  assert.equal(out.risk, '地面可能显空')
})

test('补丁字段大小写/别名归一，认不出的字段留痕不静默丢弃', () => {
  const out = normalizePatches({
    patches: [
      { field: 'Light', find: 'dark blue', replace: 'dim but readable' },
      { field: 'Subject', find: 'hundreds of sheets', replace: 'about two dozen sheets' },
      { field: 'framing', find: 'horizon', replace: 'horizon low in the frame' },
      { field: '光（Lighting）', find: 'too dark', replace: 'dim but readable' },
      { field: 'nope', find: 'a', replace: 'b' },
    ],
  })
  assert.deepEqual(out.patches.map(p => p.field), ['lighting', 'subject', 'frame', 'lighting'])
  assert.equal(out.warnings.length, 1)
  assert.match(out.warnings[0], /nope/)
})

test('reviseImagePrompt：一个补丁都认不出时报错，不当成功返回', async () => {
  await assert.rejects(
    reviseImagePrompt({}, {
      current: { subject: 'a soldier' },
      feedback: '人小一点',
      call: async () => ({
        text: JSON.stringify({ patches: [{ field: 'nope', find: 'a', replace: 'b' }] }),
      }),
    }),
    /没有给出可应用的补丁.*nope/,
  )
})

test('applied：只动点名的那一段，其他字段原样不动', () => {
  const current = {
    lighting: 'night, dark blue but never black',
    subject: 'hundreds of white sheets across the floor',
    frame: 'horizon slightly above the middle',
  }
  const { next, misses } = applyPatches(current, [
    {
      field: 'subject',
      find: 'hundreds of white sheets across the floor',
      replace: 'about two dozen sheets against the skirting',
    },
  ])
  assert.equal(next.subject, 'about two dozen sheets against the skirting')
  assert.equal(next.lighting, current.lighting)
  assert.equal(next.frame, current.frame)
  assert.equal(misses.length, 0)
})

test('find 对不上时原样保留并报告，不误替换', () => {
  const current = { subject: 'a soldier running' }
  const { next, misses } = applyPatches(current, [
    { field: 'subject', find: '不存在的片段', replace: 'x' },
  ])
  assert.equal(next.subject, 'a soldier running')
  assert.equal(misses.length, 1)
  assert.equal(misses[0].field, 'subject')
})

test('style 补丁直接换风格 id，不需要 find', () => {
  const { next } = applyPatches({ subject: 'x' }, [{ field: 'style', find: '', replace: 'flatStory' }])
  assert.equal(next.style, 'flatStory')
})

test('冲突复查：写 road 会提醒人物排队', () => {
  const warn = checkConflicts({}, [{ field: 'subject', find: 'a', replace: 'a dirt track leads to the door' }])
  assert.ok(warn.some(w => /排成一队|road/.test(w)))
})

test('冲突复查：模糊数量词会提醒放大', () => {
  const warn = checkConflicts({}, [{ field: 'subject', find: 'a', replace: 'hundreds of papers' }])
  assert.ok(warn.some(w => /数量词/.test(w)))
})

test('冲突复查：扁平风格下带质感词会提醒变写实', () => {
  const warn = checkConflicts({ style: 'flatStory' }, [
    { field: 'subject', find: 'a', replace: 'a chipped metallic radio set' },
  ])
  assert.ok(warn.some(w => /写实/.test(w)))
})

test('冲突复查：电影写实风格不会被扁平插画规则误报', () => {
  const warn = checkConflicts({ style: 'cinematic' }, [
    { field: 'subject', find: 'a', replace: 'a chipped metallic radio set' },
  ])
  assert.deepEqual(warn, [])
})

test('干净的补丁不报假警', () => {
  const warn = checkConflicts(
    { lighting: 'dim but readable' },
    [{ field: 'subject', find: 'a', replace: 'about two dozen sheets against the wall' }],
  )
  assert.deepEqual(warn, [])
})

test('可编辑字段清单稳定', () => {
  assert.deepEqual(EDITABLE_FIELDS, ['style', 'lighting', 'frame', 'subject', 'background', 'body'])
})

test('reviseImagePrompt 使用 callModel 的真实请求与 {text, model} 返回契约', async () => {
  let seen
  const out = await reviseImagePrompt({}, {
    current: { style: 'flatStory', subject: 'hundreds of sheets' },
    feedback: '纸张太多了',
    route: { provider: 'p', model: 'm' },
    call: async (_ctx, request) => {
      seen = request
      return {
        model: 'm',
        text: JSON.stringify({
          patches: [{ field: 'subject', find: 'hundreds of sheets', replace: 'about two dozen sheets' }],
          reason: '收数量',
          risk: '',
        }),
      }
    },
  })
  assert.equal(typeof seen.system, 'string')
  assert.equal(typeof seen.user, 'string')
  assert.equal(seen.maxTokens, 2000)
  assert.deepEqual(seen.route, { provider: 'p', model: 'm' })
  assert.equal('messages' in seen, false)
  assert.equal('temperature' in seen, false)
  assert.equal(out.next.subject, 'about two dozen sheets')
  assert.equal(out.reason, '收数量')
})
