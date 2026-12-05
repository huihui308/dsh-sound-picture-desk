// 助手改稿：模型输出的 JSON 根形状不一定是对象，改一句一镜的画面时也不能静默丢用户的要求。
import test from 'node:test'
import assert from 'node:assert/strict'
import { chatTurn } from '../src/chat.js'

const ITEM_ID = 'bk_chat'

function seedState() {
  return {
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: '聊天改稿测试',
      topic: '测试',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      log: [],
      segments: [
        {
          id: 'seg_plain', idx: 0, text: '旧文一。', imagePrompt: '旧画面一',
          audioPath: 'audio/s001.mp3', audioSecs: 3, imagePath: 'images/s001-1.png', shots: [],
        },
        {
          id: 'seg_shots', idx: 1, text: '旧文二。', imagePrompt: '旧画面二',
          audioPath: 'audio/s002.mp3', audioSecs: 3, imagePath: 'images/s002-1.png',
          shots: [{
            id: 'shot_2_1', idx: 0, text: '旧文二。', prompt: 'Frame: 中景\nSubject: 人物',
            imagePath: 'images/s002-1.png',
          }],
        },
      ],
    }],
    chat: [],
  }
}

/** 最小状态库：read/mutate 的契约与 store.js 一致，mutate 抛错时不落盘。 */
function fakeStore(seed) {
  let state = structuredClone(seed)
  return {
    async read() {
      return structuredClone(state)
    },
    async mutate(mutator) {
      const draft = structuredClone(state)
      const result = await mutator(draft)
      state = draft
      return { result, state: draft }
    },
    snapshot() {
      return structuredClone(state)
    },
  }
}

function fakeCtx(replyText) {
  const llm = {
    prepareCall: async () => ({
      config: {},
      stream: async function* () {
        yield { type: 'text-delta', text: replyText }
        yield { type: 'finish', reason: { kind: 'stop' } }
      },
    }),
  }
  return {
    get(name) {
      if (name === 'llm') return llm
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake', model: 'fake' }) }
      return null
    },
  }
}

test('chat：模型只回 null / 数字时给可读引导，不再抛 500', async () => {
  for (const text of ['```json\nnull\n```', '```json\n42\n```']) {
    const store = fakeStore(seedState())
    const result = await chatTurn(fakeCtx(text), store, { itemId: ITEM_ID, message: '改一下' })
    assert.equal(result.applied, 0)
    assert.match(result.reply, /没改动任何段落/)
    assert.equal(store.snapshot().chat.length, 2, '这轮对话还是要记下来')
  }
})

test('chat：模型只回段落数组时按改稿处理，不把提案丢掉', async () => {
  const store = fakeStore(seedState())
  const text = JSON.stringify([{ id: 'seg_plain', text: '新文一。' }])
  const result = await chatTurn(fakeCtx(text), store, { itemId: ITEM_ID, message: '第一段改短' })
  assert.equal(result.applied, 1)
  assert.equal(result.reply, '改好了。')
  const seg = store.snapshot().items[0].segments[0]
  assert.equal(seg.text, '新文一。')
  assert.equal(seg.audioPath, null, '改文字要作废旧音频')
  assert.equal(seg.imagePath, null)
})

test('chat：一句一镜同时改文字和画面时整条提案被拒，画面要求不静默丢失', async () => {
  const store = fakeStore(seedState())
  const text = JSON.stringify({
    reply: '改了',
    segments: [{ id: 'seg_shots', text: '新文二。', imagePrompt: '新画面二' }],
  })
  await assert.rejects(
    chatTurn(fakeCtx(text), store, { itemId: ITEM_ID, message: '第二段文字和画面都改' }),
    err => {
      assert.equal(err.status, 400)
      assert.match(err.message, /分镜图页/)
      return true
    },
  )
  const seg = store.snapshot().items[0].segments[1]
  assert.equal(seg.text, '旧文二。', '校验失败不能半改文字')
  assert.equal(seg.imagePrompt, '旧画面二')
  assert.equal(seg.shots.length, 1)
})

test('chat：一句一镜纯改画面仍被拦住，普通段改画面照常生效', async () => {
  const store = fakeStore(seedState())
  await assert.rejects(
    chatTurn(fakeCtx(JSON.stringify({ segments: [{ id: 'seg_shots', imagePrompt: '新画面二' }] })), store, {
      itemId: ITEM_ID, message: '第二段画面改夜戏',
    }),
    /分镜图页/,
  )
  const result = await chatTurn(
    fakeCtx(JSON.stringify({ segments: [{ id: 'seg_plain', imagePrompt: '新画面一' }] })),
    store,
    { itemId: ITEM_ID, message: '第一段画面改夜戏' },
  )
  assert.equal(result.applied, 1)
  assert.equal(store.snapshot().items[0].segments[0].imagePrompt, '新画面一')
})
