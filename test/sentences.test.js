import test from 'node:test'
import assert from 'node:assert/strict'
import { splitSentences } from '../src/sentences.js'

test('中文按句末标点切，收尾引号跟着前一句', () => {
  const rows = splitSentences('话说那年头，长江上炮台一座连一座，都说固若金汤。可谁也没想到，一座炮台丢了，整条防线跟着塌了。这座炮台，就是江阴要塞。')
  assert.deepEqual(rows, [
    '话说那年头，长江上炮台一座连一座，都说固若金汤。',
    '可谁也没想到，一座炮台丢了，整条防线跟着塌了。',
    '这座炮台，就是江阴要塞。',
  ])
  const quoted = splitSentences('他说：“守住。”然后走了。')
  assert.deepEqual(quoted, ['他说：“守住。”', '然后走了。'])
})

test('英文句号不切小数，感叹号问号照切', () => {
  assert.deepEqual(splitSentences('It was 1937. The guns fell silent! Then came the ships.'), [
    'It was 1937.', 'The guns fell silent!', 'Then came the ships.',
  ])
  assert.deepEqual(splitSentences('It cost 3.5 million.'), ['It cost 3.5 million.'])
})

test('英文缩写 U.S. / Mr. / Dr. 不当作句末，结尾缩写仍能收句', () => {
  assert.deepEqual(splitSentences('Mr. Smith saw the U.S. economy change.'), ['Mr. Smith saw the U.S. economy change.'])
  assert.deepEqual(splitSentences('Dr. Jones arrived at 3.5 p.m. Then he left.'), ['Dr. Jones arrived at 3.5 p.m.', 'Then he left.'])
  assert.deepEqual(splitSentences('He joined Acme Inc. The next day he quit.'), ['He joined Acme Inc.', 'The next day he quit.'])
  assert.deepEqual(splitSentences('He joined Acme Inc.'), ['He joined Acme Inc.'])
})

test('没有标点的长句按逗号兜底，太短的碎片并回去', () => {
  const rows = splitSentences('这是一段没有句号的很长的话，一个逗号接一个逗号，再一个逗号，继续往下说，说到了第七个逗号，还没有停，最后终于到这里结束了')
  assert.ok(rows.length > 1)
  assert.ok(rows.every(row => row.length >= 4))
})

test('英文末句缺句末标点时，并句保留句间空格', () => {
  // 模型给的英文末句很常缺句号；并回上一句时不能把空格吞掉，否则字幕/旁白出现粘连
  assert.deepEqual(splitSentences('He left. Then he came back'), ['He left. Then he came back'])
  assert.deepEqual(splitSentences('In 1937 the guns fell silent. Nobody expected what came next'), [
    'In 1937 the guns fell silent. Nobody expected what came next',
  ])
  assert.deepEqual(splitSentences('He left! Then he came back'), ['He left! Then he came back'])
  // 中文不需要空格
  assert.deepEqual(splitSentences('他走了。然后又回来了'), ['他走了。然后又回来了'])
})

test('空串、纯空白、单句都稳定', () => {
  assert.deepEqual(splitSentences(''), [])
  assert.deepEqual(splitSentences('   '), [])
  assert.deepEqual(splitSentences('只有一句。'), ['只有一句。'])
  assert.deepEqual(splitSentences('没有句号的一句'), ['没有句号的一句'])
})
