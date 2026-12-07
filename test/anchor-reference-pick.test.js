// 参考图选择（人物层）：定稿的人物图才挂，未定稿/场景/没点名都不挂，每镜最多 1 张。
import test from 'node:test'
import assert from 'node:assert/strict'
import { referenceImages } from '../src/host.js'

const dirs = { base: '/tmp/sd-ref-pick' }
const now = '2026-12-03T00:00:00.000Z'

function anchor(over = {}) {
  return {
    id: 'anc_x', name: '班超', kind: 'person', desc: '四十岁上下的中原男子',
    keywords: [], candidates: [], approved: null, source: 'extract', at: now, ...over,
  }
}

const item = {
  anchors: [
    // 提取后画候选再定稿：以前被 source === 'upload' 挡掉，这条必须能选中
    anchor({ id: 'anc_ban', name: '班超', keywords: ['定远侯'], approved: 'anchors/ban.png', candidates: ['anchors/ban.png'] }),
    // 已画过但没定稿
    anchor({ id: 'anc_gan', name: '甘英', approved: null, candidates: ['anchors/gan.png'] }),
    // 场景：定稿了也不当参考图，免得锁死构图和光线
    anchor({ id: 'anc_scene', name: '洛阳城门', kind: 'scene', desc: '城门与街市', approved: 'anchors/scene.png', candidates: ['anchors/scene.png'] }),
    // 手动上传的人物照片（老用法，保持可用）
    anchor({ id: 'anc_jp', name: '日军士兵', desc: '昭五式军装', keywords: ['日军'], approved: 'anchors/jp.png', candidates: ['anchors/jp.png'], source: 'upload' }),
  ],
}

test('定稿人物被点名时入选；提取来源也生效', () => {
  assert.deepEqual(referenceImages(item, '班超登上城头', dirs, {}), ['/tmp/sd-ref-pick/anchors/ban.png'])
  assert.deepEqual(referenceImages(item, '定远侯环视众人', dirs, {}), ['/tmp/sd-ref-pick/anchors/ban.png'])
})

test('未定稿、场景都不入选', () => {
  assert.deepEqual(referenceImages(item, '甘英出使大秦', dirs, {}), [])
  assert.deepEqual(referenceImages(item, '洛阳城门下人来人往', dirs, {}), [])
})

test('没点名不带图', () => {
  assert.deepEqual(referenceImages(item, '一支队伍向西出发', dirs, {}), [])
})

test('每镜最多 1 张', () => {
  const both = referenceImages(item, '班超与日军士兵同框', dirs, {})
  assert.equal(both.length, 1)
  assert.equal(both[0], '/tmp/sd-ref-pick/anchors/ban.png')
})

test('anchorRefs=false 时整体关闭', () => {
  assert.deepEqual(referenceImages(item, '班超登上城头', dirs, { anchorRefs: false }), [])
  assert.equal(referenceImages(item, '班超登上城头', dirs, { anchorRefs: true }).length, 1)
})

test('风格板排在参考图第一位，人物排第二', () => {
  const refs = referenceImages(item, '班超登上城头', dirs, { styleRef: '/tmp/style/flatExplain.png' })
  assert.deepEqual(refs, ['/tmp/style/flatExplain.png', '/tmp/sd-ref-pick/anchors/ban.png'])
})

test('anchorRefs=false 只关人物，不关风格板', () => {
  assert.deepEqual(
    referenceImages(item, '班超登上城头', dirs, { styleRef: '/tmp/style/flatExplain.png', anchorRefs: false }),
    ['/tmp/style/flatExplain.png'],
  )
})

test('styleSheet=false 时风格板也关掉', () => {
  assert.deepEqual(
    referenceImages(item, '班超登上城头', dirs, { styleRef: '/tmp/style/flatExplain.png', styleSheet: false }),
    ['/tmp/sd-ref-pick/anchors/ban.png'],
  )
})
