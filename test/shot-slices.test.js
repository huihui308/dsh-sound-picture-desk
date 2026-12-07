import test from 'node:test'
import assert from 'node:assert/strict'

import { planShotSlices } from '../src/render.js'

test('超过最长镜头时先切满上限，剩余帧留到最后一段', () => {
  assert.deepEqual(planShotSlices(240, 135), [135, 105])
})

test('未超过上限时保持单个镜头', () => {
  assert.deepEqual(planShotSlices(120, 135), [120])
})

test('上限为 0 时关闭快剪', () => {
  assert.deepEqual(planShotSlices(20, 0), [20])
})

test('多段时除最后一段外都使用上限', () => {
  assert.deepEqual(planShotSlices(400, 135), [135, 135, 130])
})
