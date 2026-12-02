// 一句一镜的切句回归：模型只写提示词，旁白与句子必须原样落到 seg.shots。
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ITEM_ID = 'bk_shot_plan'

test('一句一镜切句：按句号切、模型提示词按句对上、旁白不动', { timeout: 30_000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-shots-plan-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  const now = new Date().toISOString()
  const texts = ['第一段第一句。第一段第二句。第一段第三句。', '第二段第一句。第二段第二句。']
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: '一句一镜切句测试',
      topic: '测试',
      createdAt: now,
      updatedAt: now,
      log: [],
      settings: { shotMode: 'sentence' },
      segments: texts.map((text, idx) => ({
        id: `seg_${idx + 1}`, idx, text, imagePrompt: `整段画面 ${idx + 1}`, audioPath: `audio/s00${idx + 1}.mp3`, audioSecs: 3,
      })),
    }],
  }))

  // 假模型：按请求里的句子数回提示词，验证数量对得上
  const llm = {
    prepareCall: async () => ({
      config: {},
      stream: async function* () {
        const payload = {
          segments: [
            { idx: 0, prompts: ['画面一', '画面二', '画面三'] },
            { idx: 1, prompts: ['画面四', '画面五'] },
          ],
        }
        yield { type: 'text-delta', text: JSON.stringify(payload) }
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
  try {
    const started = await fetch(base + '/shots/plan', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ITEM_ID }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const result = await taskOf(ITEM_ID).promise
    assert.equal(result.ok, true, result.error)

    const state = JSON.parse(await readFile(join(home, 'sound-picture-desk', 'state.json'), 'utf8'))
    const item = state.items[0]
    assert.equal(item.segments[0].text, texts[0], '旁白原文被改动了')
    assert.equal(item.segments[0].audioPath, 'audio/s001.mp3', '音频被清掉了')
    assert.deepEqual(item.segments[0].shots.map(shot => shot.text), ['第一段第一句。', '第一段第二句。', '第一段第三句。'])
    assert.deepEqual(item.segments[0].shots.map(shot => shot.prompt), ['画面一', '画面二', '画面三'])
    assert.deepEqual(item.segments[1].shots.map(shot => shot.text), ['第二段第一句。', '第二段第二句。'])
    assert.deepEqual(item.segments[1].shots.map(shot => shot.prompt), ['画面四', '画面五'])
    assert.ok(item.segments[0].shots.every(shot => shot.imagePath === null))
  } finally {
    await new Promise(resolve => server.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    await rm(home, { recursive: true, force: true })
  }
})
