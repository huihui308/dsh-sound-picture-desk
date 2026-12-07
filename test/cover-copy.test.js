import test from 'node:test'
import assert from 'node:assert/strict'

import { buildCoverBackgroundPrompt, deriveCoverCopy, pickYouTubeCoverImage, wrapCoverHeadline } from '../src/covers.js'

test('H3 封面底图提示词：带主题、右侧纯深色信息区、禁文字', () => {
  const en = buildCoverBackgroundPrompt({ topic: 'Alibaba 1999 to 2026', language: 'en' })
  assert.match(en, /Alibaba 1999 to 2026/)
  assert.match(en, /right 30%/)
  assert.match(en, /dark navy/i)
  assert.match(en, /no text/i)

  const zh = buildCoverBackgroundPrompt({ topic: '阿里巴巴 1999-2026', language: 'zh' })
  assert.match(zh, /阿里巴巴 1999-2026/)
  assert.match(zh, /右侧 30%/)
  assert.match(zh, /不要文字/)
})

test('英文公司标题拆成短主标题、年份副标题和年数徽章', () => {
  assert.deepEqual(deriveCoverCopy({
    title: 'Alibaba: From 1999 to 2026',
    language: 'en',
  }), {
    headline: 'ALIBABA',
    subline: '1999 → 2026',
    badge: '27 YEARS',
  })
})

test('中文公司标题同样拆成年份信息，但徽章用中文', () => {
  assert.deepEqual(deriveCoverCopy({
    title: '阿里巴巴 1999-2026',
    language: 'zh',
  }), {
    headline: '阿里巴巴',
    subline: '1999 → 2026',
    badge: '27 年',
  })
})

test('冷开场标题优先做封面钩子，年份副标题和徽章仍保留', () => {
  assert.deepEqual(deriveCoverCopy({
    title: 'Alibaba: From 1999 to 2026',
    hook: 'The 18.2 Billion Yuan Fine',
    language: 'en',
  }), {
    headline: 'THE 18.2 BILLION YUAN FINE',
    subline: '1999 → 2026',
    badge: '27 YEARS',
  })
  assert.deepEqual(deriveCoverCopy({
    title: '阿里巴巴 1999-2026',
    hook: '182 亿的罚单',
    language: 'zh',
  }), {
    headline: '182 亿的罚单',
    subline: '1999 → 2026',
    badge: '27 年',
  })
})

test('没有年份的标题保留可读主标题，不凭空编徽章', () => {
  assert.deepEqual(deriveCoverCopy({
    title: '为什么罗马会灭亡',
    language: 'zh',
  }), {
    headline: '为什么罗马会灭亡',
    subline: '',
    badge: '',
  })
})

test('封面底图跳过空建立镜头，优先选人物近景', () => {
  const item = {
    segments: [
      {
        imagePath: 'images/empty.png',
        shots: [{
          imagePath: 'images/empty.png',
          prompt: 'Frame: 全景\nSubject: 室内空无一人，只有木梯和涂料桶',
        }],
      },
      {
        imagePath: 'images/ma-yun.png',
        shots: [{
          imagePath: 'images/ma-yun.png',
          prompt: 'Frame: 近景，平机位\nSubject: 马云站在白板前，右手握笔正在画方框',
        }],
      },
    ],
  }

  assert.equal(pickYouTubeCoverImage(item), 'images/ma-yun.png')
})

test('场景参考名只出现在环境里时，不能压过真正的人物镜头', () => {
  const item = {
    anchors: [
      { name: '马云', kind: 'person' },
      { name: '湖畔花园公寓', kind: 'scene' },
    ],
    segments: [{
      imagePath: 'images/room.png',
      shots: [
        {
          imagePath: 'images/room.png',
          prompt: 'Frame: 全景\nSubject: 马云和一群人围桌坐着\nEnvironment: 湖畔花园公寓',
        },
        {
          imagePath: 'images/ma-yun.png',
          prompt: 'Frame: 近景\nSubject: 马云站在白板前，右手握笔',
          environment: '办公室',
        },
      ],
    }],
  }

  assert.equal(pickYouTubeCoverImage(item), 'images/ma-yun.png')
})

test('没有可用分镜时回退第一张图', () => {
  const item = {
    segments: [{ imagePath: 'images/only.png', shots: [] }],
  }

  assert.equal(pickYouTubeCoverImage(item), 'images/only.png')
})

test('长封面标题最多折成两行，避免从信息板右侧溢出', () => {
  assert.deepEqual(wrapCoverHeadline('阿里巴巴的整个历史', 'zh'), ['阿里巴巴的', '整个历史'])
  assert.deepEqual(wrapCoverHeadline('WARREN BUFFETT', 'en'), ['WARREN', 'BUFFETT'])
  assert.deepEqual(wrapCoverHeadline('NVIDIA', 'en'), ['NVIDIA'])
})
