import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'

let definition
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
vm.runInNewContext(source, {
  window: {
    __ModuleLoader__: {
      load(next) { definition = next },
    },
  },
})

class Component {}

const React = {
  Component,
  createElement() {},
  Fragment: {},
  useCallback(fn) { return fn },
  useEffect() {},
  useMemo(fn) { return fn() },
  useRef(value) { return { current: value } },
  useState(value) { return [typeof value === 'function' ? value() : value, () => {}] },
}
const { segmentsNeedingPromptRepair } = definition.factory(() => React).__test

const FULL = 'Frame: 中景，50mm\nSubject: 班超握着刀柄\nEnvironment: 土屋\nForeground: 木柱\nLight: 窗光'

test('五段齐全的句子不用补切', () => {
  const item = { segments: [{ id: 'seg_1', text: '甲。', shots: [{ text: '甲。', prompt: FULL }] }] }
  assert.deepEqual(Array.from(segmentsNeedingPromptRepair(item)), [])
})

test('Foreground 是可选字段，缺了不算坏提示词', () => {
  const prompt = 'Frame: 中景\nSubject: 班超握着刀柄\nEnvironment: 土屋\nLight: 窗光'
  const item = { segments: [{ id: 'seg_1', text: '甲。', shots: [{ text: '甲。', prompt }] }] }
  assert.deepEqual(Array.from(segmentsNeedingPromptRepair(item)), [])
})

test('旁白兜底、缺字段、Subject 直接抄句子的段都要补切', () => {
  const long = `这是一句很长的旁白，${'用来测试兜底截断。'.repeat(40)}结尾。`
  const item = {
    segments: [
      { id: 'ok', text: '甲。', shots: [{ text: '甲。', prompt: FULL }] },
      { id: 'plain', text: '乙。', shots: [{ text: '乙。', prompt: '乙。' }] },
      { id: 'no-light', text: '丙。', shots: [{ text: '丙。', prompt: 'Frame: 中景\nSubject: 丙\nEnvironment: 土屋' }] },
      { id: 'copy', text: '丁。', shots: [{ text: '丁。', prompt: 'Frame: 中景\nSubject: 丁。\nEnvironment: 土屋\nLight: 窗光' }] },
      // 长句兜底会把旁白截到 300 字，Subject 是原句的前缀，也要认出来
      { id: 'copy-long', text: long, shots: [{ text: long, prompt: `Frame: 中景\nSubject: ${long.slice(0, 300)}\nEnvironment: 土屋\nLight: 窗光` }] },
      { id: 'unplanned', text: '戊。', shots: [] },
      { id: 'empty', text: '', shots: [] },
    ],
  }
  assert.deepEqual(Array.from(segmentsNeedingPromptRepair(item)), ['plain', 'no-light', 'copy', 'copy-long', 'unplanned'])
})

test('只有事件、没有动作几何的句子也要补切', () => {
  const eventOnly = 'Frame: 中景\nSubject: 班超右手刚松开笔，笔正落向竹简，抬头直视前方\nEnvironment: 土屋\nLight: 窗光'
  const geometry = 'Frame: 中景\nSubject: 班超右手五指张开、掌心朝下、手中空无一物；毛笔脱手悬空，笔尖朝下，笔尖与竹简之间有空隙\nEnvironment: 土屋\nLight: 窗光'
  const item = {
    segments: [
      { id: 'event', text: '甲。', shots: [{ text: '甲。', prompt: eventOnly }] },
      { id: 'geom', text: '乙。', shots: [{ text: '乙。', prompt: geometry }] },
      // 「绑腿」是名词，不该被当成瞬态动作
      { id: 'bound', text: '丙。', shots: [{ text: '丙。', prompt: 'Frame: 中景\nSubject: 田虑小腿缠麻布绑腿，一手勒缰\nEnvironment: 土屋\nLight: 窗光' }] },
    ],
  }
  assert.deepEqual(Array.from(segmentsNeedingPromptRepair(item)), ['event'])
})

test('空项目不报错', () => {
  assert.deepEqual(Array.from(segmentsNeedingPromptRepair({})), [])
  assert.deepEqual(Array.from(segmentsNeedingPromptRepair(null)), [])
})
