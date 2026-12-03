// 一句一镜漏句：模型少给提示词时要自动补问，补不到才用旁白兜底并留日志。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_shot_plan_retry'
const TEXTS = ['第一段第一句。第一段第二句。', '第二段第一句。第二段第二句。']

/** 起一个带假模型的 Host；respond(callIndex) 返回这一轮模型输出的 JSON 对象。 */
async function mountHost(respond, texts = TEXTS) {
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-shots-retry-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  const now = new Date().toISOString()
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: '漏句补问测试',
      topic: '测试',
      createdAt: now,
      updatedAt: now,
      log: [],
      settings: { shotMode: 'sentence' },
      segments: texts.map((text, idx) => ({ id: `seg_${idx + 1}`, idx, text, imagePrompt: '' })),
    }],
  }))

  let calls = 0
  const llm = {
    prepareCall: async () => ({
      config: {},
      stream: async function* () {
        calls += 1
        const output = respond(calls)
        yield { type: 'text-delta', text: typeof output === 'string' ? output : JSON.stringify(output) }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
  }
  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const ctx = {
    webServer,
    connection,
    get: name => {
      if (name === 'webServer') return webServer
      if (name === 'connection') return connection
      if (name === 'llm') return llm
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'fake' }) }
      return null
    },
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
  assert.ok(handler)
  const server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
  return {
    base,
    calls: () => calls,
    async cleanup() {
      await new Promise(resolve => server.close(resolve))
      process.env.HOME = saved.HOME
      process.env.DSH_HOME = saved.DSH_HOME
      await rm(home, { recursive: true, force: true })
    },
    async state() {
      return JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
    },
  }
}

async function plan(host) {
  const started = await fetch(host.base + '/shots/plan', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ITEM_ID }),
  })
  assert.equal(started.status, 200)
  const { taskOf } = await import('../src/jobs.js')
  const result = await taskOf(ITEM_ID).promise
  assert.equal(result.ok, true, result.error)
}

test('模型漏段时自动补问，补到的结构化提示词落库并保持旁白不动', { timeout: 30_000 }, async () => {
  const host = await mountHost(call => {
    if (call === 1) {
      // 第一轮只回第 1 段，第 2 段整段漏掉
      return {
        segments: [{
          idx: 0,
          prompts: [
            {
              frame: '横屏中景，机位齐胸，主体占画面三分之一',
              subject: '班超，四十岁上下，瘦长脸、短硬络腮胡，黑帻束发，靛青长袍外披赭褐短襦，腰佩环首刀',
              environment: '昏暗土屋，土墙、木柱',
              foreground: '木柱压住画面两侧',
              light: '窗洞日光从左侧射入，暖白',
            },
            '一名侍者端着食盘，盘中胡饼倾斜欲落',
          ],
        }],
      }
    }
    // 补问只问漏掉的第 2 段，idx 相对这一小批从 0 开始
    return { segments: [{ idx: 0, prompts: ['补问：第二名汉军持戟站立', '补问：帐外驼队启程'] }] }
  })
  try {
    await plan(host)
    assert.equal(host.calls(), 2, '第一轮 + 一次补问')
    const item = (await host.state()).items[0]
    assert.deepEqual(item.segments[0].shots.map(shot => shot.text), ['第一段第一句。', '第一段第二句。'])
    assert.equal(item.segments[0].text, TEXTS[0], '旁白原文被改动了')
    const [first] = item.segments[0].shots
    assert.match(first.prompt, /^Frame: 横屏中景/)
    assert.match(first.prompt, /Subject: 班超，四十岁上下/)
    assert.match(first.prompt, /Foreground: 木柱/)
    assert.equal(item.segments[0].shots[1].prompt, '一名侍者端着食盘，盘中胡饼倾斜欲落')
    // 漏掉的第 2 段被补回来了，而不是退回旁白
    assert.deepEqual(item.segments[1].shots.map(shot => shot.prompt), ['补问：第二名汉军持戟站立', '补问：帐外驼队启程'])
  } finally {
    await host.cleanup()
  }
})

test('补问仍失败时退回旁白兜底，并写日志不再静默', { timeout: 30_000 }, async () => {
  const host = await mountHost(() => ({ segments: [] }))
  try {
    await plan(host)
    assert.equal(host.calls(), 2, '第一轮 + 一次补问')
    const item = (await host.state()).items[0]
    assert.deepEqual(item.segments[0].shots.map(shot => shot.prompt), ['第一段第一句。', '第一段第二句。'])
    assert.deepEqual(item.segments[1].shots.map(shot => shot.prompt), ['第二段第一句。', '第二段第二句。'])
    const log = item.log.map(row => row.text).join('\n')
    assert.match(log, /按句切分缺 4 句（第 1、2 段），已用旁白兜底/)
  } finally {
    await host.cleanup()
  }
})

test('模型返回坏 JSON 时，日志留下 finish、长度和头尾片段', { timeout: 30_000 }, async () => {
  const host = await mountHost(() => '{"segments": [')
  try {
    await plan(host)
    const item = (await host.state()).items[0]
    const log = item.log.map(row => row.text).join('\n')
    assert.match(log, /模型没有返回可解析的 JSON/)
    assert.match(log, /finish=stop/)
    assert.match(log, /输出 \d+ 字/)
    assert.match(log, /segments/)
  } finally {
    await host.cleanup()
  }
})

test('模型连续三批不给可用提示词时停止切句，不再空转十几分钟', { timeout: 30_000 }, async () => {
  // 12 段 = 3 批；模型全程返回空 JSON，第三批后必须收手
  const texts = Array.from({ length: 12 }, (_, i) => `第${i + 1}段第一句。第${i + 1}段第二句。`)
  const host = await mountHost(() => ({ segments: [] }), texts)
  try {
    await plan(host)
    assert.equal(host.calls(), 3, '连续三批就停，不该把 12 段全跑完再逐段补问')
    const item = (await host.state()).items[0]
    assert.deepEqual(item.segments[0].shots.map(shot => shot.prompt), ['第1段第一句。', '第1段第二句。'])
    const log = item.log.map(row => row.text).join('\n')
    assert.match(log, /连续 3 批没有返回可用提示词/)
    assert.match(log, /已用旁白兜底/)
  } finally {
    await host.cleanup()
  }
})
