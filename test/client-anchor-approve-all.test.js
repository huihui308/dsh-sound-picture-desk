// 一键定稿的筛选口径：只动「有图但还没定稿」的，已定稿与没画过的一律不碰。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

let definition
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
vm.runInNewContext(source, {
  window: {
    __ModuleLoader__: {
      load(next) { definition = next },
    },
  },
})

class Component {}

const React = {
  Component,
  createElement() {},
  Fragment: {},
  useCallback(fn) { return fn },
  useEffect() {},
  useMemo(fn) { return fn() },
  useRef(value) { return { current: value } },
  useState(value) { return [typeof value === 'function' ? value() : value, () => {}] },
}
const { anchorsToFinalize, latestAnchorCandidate } = definition.factory(() => React).__test

test('一键定稿只挑有候选且未定稿的条目', () => {
  const anchors = [
    { id: 'a', approved: 'anchors/a-2.png', candidates: ['anchors/a-1.png', 'anchors/a-2.png'] },
    { id: 'b', approved: null, candidates: ['anchors/b-1.png', 'anchors/b-2.png'] },
    { id: 'c', approved: null, candidates: [] },
    { id: 'd', approved: null },
    { id: 'e', approved: null, candidates: ['anchors/e-1.png'] },
  ]
  assert.deepEqual(anchorsToFinalize(anchors).map(row => row.id), ['b', 'e'])
})

test('没有候选的条目不会因为候选字段缺失而报错', () => {
  assert.deepEqual(Array.from(anchorsToFinalize([{ id: 'x' }])), [])
  assert.deepEqual(Array.from(anchorsToFinalize(undefined)), [])
})

test('批量定稿取最新一张候选，和单条 approve 的默认一致', () => {
  assert.equal(latestAnchorCandidate({ candidates: ['anchors/b-1.png', 'anchors/b-2.png'] }), 'anchors/b-2.png')
  assert.equal(latestAnchorCandidate({ candidates: [] }), null)
  assert.equal(latestAnchorCandidate(undefined), null)
})
