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
const { projectThumb } = definition.factory(() => React).__test

test('一句一镜项目用真实的分镜图，不能用写死的 s001.png', () => {
  const item = {
    counts: { imaged: 87 },
    segments: [{
      id: 'seg_1',
      shots: [
        { imagePath: 'images/s001-1.png', imageAt: '2026-12-02T09:20:00.000Z' },
        { imagePath: 'images/s001-2.png', imageAt: '2026-12-02T09:20:01.000Z' },
      ],
    }],
  }
  const thumb = projectThumb(item)
  assert.equal(thumb.src, 'images/s001-1.png')
  assert.equal(thumb.at, '2026-12-02T09:20:00.000Z')
})

test('一段一图项目退回段图，跳过没有图的段', () => {
  const item = {
    segments: [
      { id: 'seg_1', imagePath: null, shots: [] },
      { id: 'seg_2', imagePath: 'images/s002.png', imageAt: '2026-12-02T09:21:00.000Z', shots: [] },
    ],
  }
  const thumb = projectThumb(item)
  assert.equal(thumb.src, 'images/s002.png')
  assert.equal(thumb.at, '2026-12-02T09:21:00.000Z')
})

test('没有分镜图时退回成片封面', () => {
  const item = {
    segments: [],
    cover: { path: 'covers/cover-1.png', at: '2026-12-02T10:15:00.000Z' },
  }
  const thumb = projectThumb(item)
  assert.equal(thumb.src, 'covers/cover-1.png')
  assert.equal(thumb.at, '2026-12-02T10:15:00.000Z')
})

test('什么都没有就不渲染缩略图', () => {
  assert.equal(projectThumb({ segments: [] }), null)
  assert.equal(projectThumb({}), null)
})
