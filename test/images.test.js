import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import {
  buildPrompt, composePrompt, truncatePrompt,
  downloadImageUrl, isPrivateAddress, requestPinnedImage,
  describeTransportError, generateImage,
} from '../src/images.js'
import { VISUAL_STYLES } from '../src/script.js'

test('短 prompt 不会被截断', () => {
  const prompt = buildPrompt('一个人站在城楼上，身后是夜色', 'cinematic')
  assert.equal(truncatePrompt(prompt, VISUAL_STYLES.cinematic.suffix), prompt)
})

test('长正文截断后风格后缀完整保留，总长不超过 1500', () => {
  const content = '中'.repeat(1600)
  const suffix = VISUAL_STYLES.cinematic.suffix
  const prompt = buildPrompt(content, 'cinematic')
  assert.ok(prompt.length > 1500)

  const out = truncatePrompt(prompt, suffix)
  assert.ok(out.length <= 1500, `截断后长度 ${out.length}`)
  assert.ok(out.startsWith(suffix), '风格后缀必须完整保留')
  assert.match(out, /Aspect: vertical 9:16 composition$/)
  assert.match(out, /vertical 9:16/)
  assert.match(out, /no text, no watermark/)
  assert.ok(out.includes(content.slice(0, 100)), '正文开头的内容描述要保留')
  // 防回归：旧行为从尾部盲截 1500 字，会正好把后缀切掉
  assert.equal(prompt.slice(0, 1500).endsWith(suffix), false)
})

test('不同风格的截断都保住自己的后缀', () => {
  const content = '雨'.repeat(2000)
  for (const [styleId, style] of Object.entries(VISUAL_STYLES)) {
    const out = truncatePrompt(buildPrompt(content, styleId), style.suffix)
    assert.ok(out.length <= 1500, `${styleId} 长度 ${out.length}`)
    assert.ok(out.startsWith(style.suffix), `${styleId} 后缀被截断`)
    assert.match(out, /Aspect: vertical 9:16 composition$/, `${styleId} 画幅被截断`)
    assert.equal(out.split(style.suffix).length - 1, 1, `${styleId} 风格重复`)
  }
})

test('六段超长 prompt 截断后保留每个结构字段、风格和横屏画幅', () => {
  const suffix = VISUAL_STYLES.cinematic.suffix
  const long = 'x'.repeat(500)
  const prompt = composePrompt({
    lighting: `Lighting ${long}`,
    frame: `Frame ${long}`,
    subject: `Subject ${long}`,
    background: `Background ${long}`,
    body: `Body ${long}`,
  }, 'cinematic', { width: 2048, height: 1152 })
  const out = truncatePrompt(prompt, suffix)
  assert.ok(out.length <= 1500, `截断后长度 ${out.length}`)
  assert.ok(out.startsWith(suffix))
  assert.match(out, /Lighting:/)
  assert.match(out, /Frame:/)
  assert.match(out, /Subject:/)
  assert.match(out, /Background:/)
  assert.match(out, /\n\nBody x/)
  assert.match(out, /Aspect: wide 16:9 framing$/)
  assert.equal(out.split(suffix).length - 1, 1, '风格后缀只能出现一次')
})

test('没有后缀时按上限直接截断；边界情况不返回超长串', () => {
  assert.equal(truncatePrompt('a'.repeat(2000), '', 1500).length, 1500)
  // 后缀本身接近上限：至少保证风格词还在、总长不超限
  const longSuffix = 's'.repeat(1499)
  const out = truncatePrompt('内容'.repeat(100) + '. ' + longSuffix, longSuffix)
  assert.ok(out.length <= 1500)
  assert.ok(out.endsWith(longSuffix))
})

test('分段长短悬殊时截断不超上限，风格与画幅仍完整', () => {
  const suffix = VISUAL_STYLES.cinematic.suffix
  const prompt = composePrompt({
    lighting: `Lighting ${'a'.repeat(320)}`,
    frame: `Frame ${'b'.repeat(360)}`,
    subject: `Subject ${'c'.repeat(1800)}`,
    background: `Background ${'d'.repeat(2700)}`,
    body: `Body ${'e'.repeat(90)}`,
  }, 'cinematic', { width: 1152, height: 2048 })
  assert.ok(prompt.length > 1500)
  const out = truncatePrompt(prompt, suffix)
  // 旧算法里短块多吃的预算不再回补，实测会到 1800+；MiniMax 对超过 1500 的 prompt 直接 400
  assert.ok(out.length <= 1500, `截断后长度 ${out.length}`)
  assert.match(out, /Aspect: vertical 9:16 composition$/)
  assert.equal(out.split(suffix).length - 1, 1, '风格后缀只能出现一次')
  // 每段都要留下开头：短块不能被前面的块挤成 1 个字
  for (const label of ['Lighting:', 'Frame:', 'Subject:', 'Background:', 'Body ']) {
    assert.ok(out.includes(label), `${label} 被整段丢掉`)
  }
})

test('私网地址识别覆盖 IPv4、IPv6 与 IPv4-mapped IPv6', () => {
  assert.equal(isPrivateAddress('127.0.0.1'), true)
  assert.equal(isPrivateAddress('169.254.169.254'), true)
  assert.equal(isPrivateAddress('10.2.3.4'), true)
  assert.equal(isPrivateAddress('::1'), true)
  assert.equal(isPrivateAddress('::ffff:127.0.0.1'), true)
  assert.equal(isPrivateAddress('::ffff:7f00:1'), true)
  assert.equal(isPrivateAddress('::7f00:1'), true)
  assert.equal(isPrivateAddress('64:ff9b::7f00:1'), true)
  assert.equal(isPrivateAddress('64:ff9b:1::7f00:1'), true)
  assert.equal(isPrivateAddress('2001::1'), true)
  assert.equal(isPrivateAddress('2002:7f00:1::1'), true)
  assert.equal(isPrivateAddress('fec0::1'), true)
  assert.equal(isPrivateAddress('8.8.8.8'), false)
})

test('公网生图服务返回本机 URL 或解析到私网时拒绝下载', async () => {
  let fetches = 0
  const requestImpl = async () => {
    fetches += 1
    throw new Error('不应发起请求')
  }
  await assert.rejects(
    downloadImageUrl('http://127.0.0.1/private.png', { requestImpl }),
    /本机或私网/,
  )
  await assert.rejects(
    downloadImageUrl('http://images.example.com/a.png', {
      requestImpl,
      lookup: async () => [{ address: '10.0.0.8', family: 4 }],
    }),
    /解析到本机或私网/,
  )
  assert.equal(fetches, 0)
})

test('图片下载重定向逐跳校验，跳到私网时被拦截', async () => {
  let fetches = 0
  const requestImpl = async () => {
    fetches += 1
    return { status: 302, location: 'http://internal.example/secret.png', buffer: Buffer.alloc(0) }
  }
  await assert.rejects(
    downloadImageUrl('https://images.example.com/a.png', {
      requestImpl,
      lookup: async host => (
        host === 'internal.example'
          ? [{ address: '169.254.169.254', family: 4 }]
          : [{ address: '8.8.8.8', family: 4 }]
      ),
    }),
    /解析到本机或私网/,
  )
  assert.equal(fetches, 1)
})

test('本机生图服务允许私网回传，同时限制响应体大小', async () => {
  const response = body => ({
    status: 200,
    location: '',
    buffer: Buffer.concat(body.map(chunk => Buffer.from(chunk))),
  })
  const ok = await downloadImageUrl('http://127.0.0.1/result.png', {
    allowPrivate: true,
    requestImpl: async () => response(['abc', 'def']),
    maxBytes: 8,
  })
  assert.equal(ok.toString(), 'abcdef')

  await assert.rejects(
    downloadImageUrl('http://127.0.0.1/result.png', {
      allowPrivate: true,
      requestImpl: async () => ({ status: 200, location: '', buffer: Buffer.from('1234567890') }),
      maxBytes: 8,
    }),
    /超过 .*MB 上限/,
  )
})

test('图片下载请求真正连接已校验的固定 IP，而不是再次解析域名', async () => {
  const server = createServer((_req, res) => {
    res.setHeader('content-type', 'image/png')
    res.end(Buffer.from('pinned-image'))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  try {
    const port = server.address().port
    const out = await requestPinnedImage(
      `http://images.example:${port}/a.png`,
      { address: '127.0.0.1', family: 4 },
      { signal: AbortSignal.timeout(2000), maxBytes: 64 },
    )
    assert.equal(out.status, 200)
    assert.equal(out.buffer.toString(), 'pinned-image')
  } finally {
    await new Promise(resolve => server.close(resolve))
  }
})

test('连接层失败：本机端口没起时给出可照做的提示，而不是裸 fetch failed', () => {
  const err = Object.assign(new TypeError('fetch failed'), {
    cause: { code: 'ECONNREFUSED', message: 'connect ECONNREFUSED 127.0.0.1:30021' },
  })
  const out = describeTransportError(err, 'http://127.0.0.1:30021/v1')
  assert.ok(out, '应识别为连接层错误')
  assert.match(out, /ECONNREFUSED|127\.0\.0\.1:30021/)
  assert.match(out, /本机生图服务/)
  assert.match(out, /补缺图/)
})

test('远程连接层失败：提示检查服务和网络，不提本机控制台', () => {
  const err = Object.assign(new TypeError('fetch failed'), {
    cause: { code: 'ETIMEDOUT', message: 'connect ETIMEDOUT 10.0.0.8:443' },
  })
  const out = describeTransportError(err, 'https://10.0.0.8/v1')
  assert.match(out, /连接超时/)
  assert.match(out, /补缺图/)
  assert.doesNotMatch(out, /Gen Studio/)
})

test('非连接层错误不劫持（HTTP 报错原样返回 null）', () => {
  assert.equal(describeTransportError(new Error('生图失败（HTTP 400）：bad prompt'), 'http://127.0.0.1:30021/v1'), null)
  assert.equal(describeTransportError(new Error('平台生图超时（300 秒）'), 'https://api.example.com/v1'), null)
})

test('generateImage 把 fetch failed 的 cause 带到最终报错里', async () => {
  const original = globalThis.fetch
  globalThis.fetch = async () => {
    throw Object.assign(new TypeError('fetch failed'), {
      cause: { code: 'ECONNREFUSED', message: 'connect ECONNREFUSED 127.0.0.1:30021' },
    })
  }
  try {
    await assert.rejects(
      generateImage(
        { imageEndpoint: 'http://127.0.0.1:30021/v1', imageModel: 'qwen-image-2.1-turbo', visualStyle: 'cinematic' },
        {},
        { content: '一个人站在城楼上', width: 1152, height: 2048 },
      ),
      err => {
        assert.match(err.message, /本机生图服务/)
        assert.match(err.message, /ECONNREFUSED/)
        assert.equal(err.code, 'ECONNREFUSED')
        return true
      },
    )
  } finally {
    globalThis.fetch = original
  }
})

test('本机参考图生图带超时：服务不回时超时失败并退回文生图', async () => {
  const originalFetch = globalThis.fetch
  const originalTimeout = AbortSignal.timeout
  const originalWarn = console.warn
  const warnings = []
  const b64 = Buffer.from('img').toString('base64')
  let calls = 0
  // 把 300 秒的超时压到 20 毫秒，模拟「连上但不回」；超时后必须退回普通文生图
  AbortSignal.timeout = () => originalTimeout(20)
  console.warn = (...args) => warnings.push(args.join(' '))
  globalThis.fetch = async (_url, options = {}) => {
    calls += 1
    if (calls === 1) {
      return new Promise((_resolve, reject) => {
        options.signal?.addEventListener(
          'abort',
          () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
          { once: true },
        )
      })
    }
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: [{ b64_json: b64 }] }) }
  }
  try {
    const out = await generateImage(
      { imageEndpoint: 'http://127.0.0.1:30021/v1', imageModel: 'qwen-image-2.1-turbo', visualStyle: 'cinematic' },
      {},
      { content: '一个人站在城楼上', width: 1152, height: 2048, references: [Buffer.from('ref')] },
    )
    assert.equal(calls, 2, '参考图超时后要退回一次文生图')
    assert.equal(out.toString(), 'img')
    assert.ok(
      warnings.some(line => line.includes('本机参考图生图超时（300 秒）')),
      `应给出超时提示，实际：${warnings.join(' | ')}`,
    )
  } finally {
    globalThis.fetch = originalFetch
    AbortSignal.timeout = originalTimeout
    console.warn = originalWarn
  }
})
