// 参考图通道：本机 Qwen 原生 /generate 收 images；失败时退回纯文生图。
import test from 'node:test'
import assert from 'node:assert/strict'
import { generateImage } from '../src/images.js'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

test('本机端点 + references：走 /generate 并带回图片', async () => {
  const original = globalThis.fetch
  let seen = null
  globalThis.fetch = async (url, options) => {
    seen = { url: String(url), body: JSON.parse(String(options?.body ?? '{}')) }
    return { ok: true, text: async () => JSON.stringify({ images: [{ b64: PNG.toString('base64') }] }) }
  }
  try {
    const buffer = await generateImage(
      { imageEndpoint: 'http://127.0.0.1:30021/v1', imageModel: 'qwen-image-2.1-turbo', visualStyle: 'cinematic' },
      {},
      { content: '两名日军士兵', width: 1152, height: 2048, references: ['/tmp/ref.png'] },
    )
    assert.deepEqual(buffer, PNG)
    assert.equal(seen.url, 'http://127.0.0.1:30021/generate')
    assert.deepEqual(seen.body.images, ['/tmp/ref.png'])
    assert.equal(seen.body.width, 1152)
    assert.equal(seen.body.height, 2048)
    assert.match(seen.body.prompt, /两名日军士兵/)
  } finally {
    globalThis.fetch = original
  }
})

test('参考图接口失败：退回 OpenAI 兼容的纯文生图', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push(String(url))
    if (String(url).endsWith('/generate')) return { ok: false, text: async () => 'boom' }
    return { ok: true, text: async () => JSON.stringify({ data: [{ b64_json: PNG.toString('base64') }] }) }
  }
  try {
    const buffer = await generateImage(
      { imageEndpoint: 'http://127.0.0.1:30021/v1', imageModel: 'qwen-image-2.1-turbo', visualStyle: 'cinematic' },
      {},
      { content: '两名日军士兵', width: 1152, height: 2048, references: ['/tmp/ref.png'] },
    )
    assert.deepEqual(buffer, PNG)
    assert.equal(calls.length, 2)
    assert.match(calls[1], /\/images\/generations$/)
  } finally {
    globalThis.fetch = original
  }
})
