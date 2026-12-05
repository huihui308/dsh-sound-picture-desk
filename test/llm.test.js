import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { callModel, extractJson } from '../src/llm.js'

/**
 * 假 llm：prepareCall 返回 {config, stream}，stream 是 async generator。
 * plans 可以是「每次调用给一组 chunk」的数组，也可以是 (index) => chunk[]。
 */
function fakeLlm(plans, { efforts = [] } = {}) {
  const calls = []
  const prepared = []
  return {
    calls,
    prepared,
    async prepareCall(config, _signal, configure) {
      const index = calls.length
      calls.push(config)
      const events = typeof plans === 'function' ? plans(index) : plans[Math.min(index, plans.length - 1)]
      const { provider: _provider, model: _model, ...controls } = config
      const resolved = configure
        ? configure(controls, { reasoning: { efforts: efforts.map(id => ({ id, name: id })) } })
        : config
      prepared.push(resolved)
      return {
        config: resolved,
        stream: async function* () {
          for (const event of events) yield event
        },
      }
    },
  }
}

function ctxFor(llm) {
  return { get: name => (name === 'llm' ? llm : null) }
}

const request = { system: 'system', user: 'user', maxTokens: 100, route: { provider: 'p', model: 'm' } }
const ok = text => [{ type: 'text-delta', text }, { type: 'finish', reason: { kind: 'stop' } }]
const failure = (kind, detail) => [{ type: 'finish', reason: { kind, failure: detail } }]

test('DSH 归一化失败码 TRANSPORT 视为瞬时：重试后成功', async () => {
  const llm = fakeLlm(index => index === 0
    ? failure('error', { message: 'fetch failed', code: 'TRANSPORT' })
    : ok('重试成功'))
  const result = await callModel(ctxFor(llm), request)
  assert.equal(result.text, '重试成功')
  assert.equal(result.stopped, 'stop')
  assert.equal(llm.calls.length, 2)
})

test('DSH 归一化失败码 TIMEOUT 视为瞬时：重试后成功', async () => {
  const llm = fakeLlm(index => index === 0
    ? failure('error', { message: 'Request timed out', code: 'TIMEOUT' })
    : ok('超时后成功'))
  const result = await callModel(ctxFor(llm), request)
  assert.equal(result.text, '超时后成功')
  assert.equal(llm.calls.length, 2)
})

test('没有归一化 code 时仍按文本兜底（旧行为不变）', async () => {
  const llm = fakeLlm(index => index === 0
    ? failure('error', { message: 'fetch failed' }) // 老路径：只有文本，没有 code
    : ok('文本兜底成功'))
  const result = await callModel(ctxFor(llm), request)
  assert.equal(result.text, '文本兜底成功')
  assert.equal(llm.calls.length, 2)
})

test('思考超过 15000 字后开始写正文时继续保留正文', async () => {
  const llm = fakeLlm([[
    ...Array.from({ length: 15001 }, () => ({ type: 'reasoning-delta', text: '想' })),
    { type: 'text-delta', text: '正文' },
    { type: 'finish', reason: { kind: 'stop' } },
  ]])
  const result = await callModel(ctxFor(llm), request)
  assert.equal(result.text, '正文')
  assert.equal(llm.calls.length, 1)
})

test('正文被 max-tokens 截断时自动提高预算并重新请求', async () => {
  const llm = fakeLlm([
    [
      { type: 'text-delta', text: '前半段' },
      { type: 'finish', reason: { kind: 'max-tokens' } },
    ],
    ok('完整正文'),
  ])
  const result = await callModel(ctxFor(llm), { ...request, maxTokens: 4000 })
  assert.equal(result.text, '完整正文')
  assert.equal(llm.calls.length, 2)
  assert.ok(llm.calls[1].maxTokens > llm.calls[0].maxTokens)
})

test('扩容后仍被长度截断时报错，不把半截正文当成功', async () => {
  const llm = fakeLlm([
    [
      { type: 'text-delta', text: '半截一' },
      { type: 'finish', reason: { kind: 'max-tokens' } },
    ],
    [
      { type: 'text-delta', text: '半截二' },
      { type: 'finish', reason: { kind: 'max-tokens' } },
    ],
  ])
  await assert.rejects(callModel(ctxFor(llm), { ...request, maxTokens: 4000 }), /长度上限截断/)
  assert.equal(llm.calls.length, 2)
})

test('只有推理没有正文时提示降低推理强度，不断言模型不适合长文', async () => {
  const llm = fakeLlm([[
    { type: 'reasoning-delta', text: '只想不写' },
    { type: 'finish', reason: { kind: 'stop' } },
  ]])
  await assert.rejects(callModel(ctxFor(llm), request), err => {
    assert.match(err.message, /降低推理强度/)
    assert.doesNotMatch(err.message, /不适合长文/)
    return true
  })
})

test('跟随默认模型时保留用户选择的 reasoningEffort', async () => {
  const llm = fakeLlm([ok('正文')])
  const ctx = {
    get: name => name === 'llm'
      ? llm
      : name === 'agentDefaultModel'
        ? { currentSelection: () => ({ provider: 'p', model: 'm', reasoningEffort: 'max' }) }
        : null,
  }
  await callModel(ctx, { system: 'system', user: 'user', maxTokens: 100 })
  assert.equal(llm.calls[0].reasoningEffort, 'max')
})

test('质量任务保留用户选择的受支持高档', async () => {
  const llm = fakeLlm([ok('正文')], { efforts: ['low', 'high', 'max'] })
  const ctx = {
    get: name => name === 'llm'
      ? llm
      : name === 'agentDefaultModel'
        ? { currentSelection: () => ({ provider: 'p', model: 'm', reasoningEffort: 'max' }) }
        : null,
  }
  await callModel(ctx, {
    system: 'system',
    user: 'user',
    maxTokens: 100,
    reasoningPreference: 'quality',
  })
  assert.equal(llm.prepared[0].reasoningEffort, 'max')
})

test('结构化任务优先选模型支持的最低推理档', async () => {
  const llm = fakeLlm([ok('正文')], { efforts: ['off', 'low', 'max'] })
  const ctx = {
    get: name => name === 'llm'
      ? llm
      : name === 'agentDefaultModel'
        ? { currentSelection: () => ({ provider: 'p', model: 'm', reasoningEffort: 'max' }) }
        : null,
  }
  await callModel(ctx, {
    system: 'system',
    user: 'user',
    maxTokens: 100,
    reasoningPreference: 'structured',
  })
  assert.equal(llm.prepared[0].reasoningEffort, 'off')
})

test('aborted 帧抛 name=AbortError（上层才能映射「已停止 / 超时」提示）', async () => {
  const llm = fakeLlm([failure('aborted', { message: 'aborted by caller', code: 'ABORTED' })])
  await assert.rejects(callModel(ctxFor(llm), request), err => {
    assert.equal(err.name, 'AbortError')
    assert.equal(err.code, 'ABORTED')
    assert.equal(err.failure.code, 'ABORTED')
    return true
  })
  assert.equal(llm.calls.length, 1)
})

test('内容错误码不重试，code/status/failure 保留在错误上', async () => {
  const llm = fakeLlm([failure('error', { message: '内容不合格', code: 'INVALID', status: 400 })])
  await assert.rejects(callModel(ctxFor(llm), request), err => {
    assert.equal(err.code, 'INVALID')
    assert.equal(err.status, 400)
    assert.equal(err.failure.code, 'INVALID')
    assert.match(err.message, /内容不合格/)
    return true
  })
  assert.equal(llm.calls.length, 1)
})

test('瞬时失败重试用尽后写 model-errors.log（目录不存在也会先创建）', async () => {
  const home = await mkdtemp(join(tmpdir(), 'spd-llm-'))
  const previous = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    const llm = fakeLlm(() => failure('error', { message: 'fetch failed', code: 'TRANSPORT' }))
    await assert.rejects(callModel(ctxFor(llm), request), /fetch failed/)
    assert.equal(llm.calls.length, 3) // 首次 + 两次重试
    // appendFile 是异步的：轮询等它落盘
    let line = ''
    for (let attempt = 0; attempt < 40 && !line; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 50))
      line = await readFile(join(home, 'sound-picture-desk', 'model-errors.log'), 'utf8').catch(() => '')
    }
    assert.match(line, /"code":"TRANSPORT"/)
    assert.match(line, /"provider":"p"/)
  } finally {
    if (previous === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previous
    await rm(home, { recursive: true, force: true })
  }
})

test('extractJson 旧行为不变：纯 JSON / 代码块 / 前后有说明文字', () => {
  assert.deepEqual(extractJson('{"a":1}'), { a: 1 })
  assert.deepEqual(extractJson('说明\n\u0060\u0060\u0060json\n{"a":2}\n\u0060\u0060\u0060\n后面还有话'), { a: 2 })
  assert.deepEqual(extractJson('前缀 {"a":{"b":3}} 后缀'), { a: { b: 3 } })
  assert.throws(() => extractJson('这里没有 JSON'), /没有返回可解析的 JSON/)
})

test('extractJson 跳过半截草稿，取最后一个完整 segments 对象', () => {
  const text = '先给一个草稿：\n{"segments":[{"idx":0,"prompts":[{"frame":"中景"}]}]}\n\n再补完整：\n{"segments":[{"idx":0},{"idx":1},{"idx":2},{"idx":3}]}'
  assert.equal(extractJson(text).segments.length, 4)
})

test('extractJson 字符串里的括号不干扰配对', () => {
  assert.deepEqual(extractJson('说明 {"a":"含 } 和 { 的字符串","b":{"c":[1,2]}} 完'), {
    a: '含 } 和 { 的字符串',
    b: { c: [1, 2] },
  })
})

test('extractJson 支持顶层数组', () => {
  assert.deepEqual(extractJson('结果：\n[{"a":1},{"a":2}]\n'), [{ a: 1 }, { a: 2 }])
})

test('extractJson 不把截断外层里的完整内层对象当答案', () => {
  // 外层 { 没闭合时，内层完整对象不能顶上来冒充根答案：
  // chat.js 拿到这种对象会缺 reply/segments，界面就伪造「改好了」。
  assert.throws(
    () => extractJson('{"reply":"改好了","segments":[{"id":"a","text":"x"},{"id":"b"'),
    /没有返回可解析的 JSON/,
  )
  assert.throws(() => extractJson('{"a":{"b":1}'), /没有返回可解析的 JSON/)
})

test('extractJson 扫描大量未闭合开括号不卡主线程', () => {
  const text = '['.repeat(50_000)
  const started = Date.now()
  assert.throws(() => extractJson(text), /没有返回可解析的 JSON/)
  const elapsed = Date.now() - started
  // 旧实现每个起点都扫到末尾，5 万个开括号要 24 秒；线性扫描应在毫秒级
  assert.ok(elapsed < 1000, `扫描 5 万个未闭合开括号耗时 ${elapsed}ms`)
})
