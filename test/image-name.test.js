// 生图文件名：已有图路径优先复用，冷开场用独立前缀，避免补段后序号后移把旧图覆盖。
import test from 'node:test'
import assert from 'node:assert/strict'
import { imageNameFor } from '../src/host.js'

test('已有 shot.imagePath 时原地复用，派生项目的共享图不会被相邻段覆盖', () => {
  assert.equal(
    imageNameFor({ idx: 1 }, { idx: 0, imagePath: 'images/s001-5.png' }),
    's001-5.png',
  )
  assert.equal(
    imageNameFor({ idx: 2 }, { idx: 3, imagePath: 'images/s001-8.png' }),
    's001-8.png',
  )
})

test('没有旧路径时按段号命名', () => {
  assert.equal(imageNameFor({ idx: 1 }, { idx: 2 }), 's002-3.png')
  assert.equal(imageNameFor({ idx: 4 }, null), 's005.png')
})

test('冷开场用 cold 前缀，不占用正片 s001', () => {
  assert.equal(imageNameFor({ idx: 0, imagePrefix: 'cold' }, { idx: 2 }), 'cold-3.png')
  assert.equal(imageNameFor({ idx: 0, imagePrefix: 'cold' }, null), 'cold.png')
})

test('非法旧路径不采用，回落段号命名', () => {
  assert.equal(imageNameFor({ idx: 3 }, { idx: 0, imagePath: '../etc/passwd' }), 's004-1.png')
  assert.equal(imageNameFor({ idx: 3 }, { idx: 0, imagePath: 'images/a/b.png' }), 's004-1.png')
})
