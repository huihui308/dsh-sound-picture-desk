// Apply the approved editorial + audio settings to bk_54f51bed60f5.
// Safe: backs up state.json first, then mutates through Store's lock.
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Store, dshHome } from '../src/store.js'

const ITEM_ID = 'bk_54f51bed60f5'
const home = dshHome()
const statePath = join(home, 'sound-picture-desk', 'state.json')
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
const backupPath = `${statePath}.bak-hg-settings-${stamp}`
await copyFile(statePath, backupPath)
console.log(`state backup: ${backupPath}`)

const store = new Store(join(home, 'sound-picture-desk'))
let changed = 0
await store.mutate(state => {
  const item = state.items.find(row => row.id === ITEM_ID)
  if (!item) throw new Error(`item not found: ${ITEM_ID}`)
  item.settings = item.settings && typeof item.settings === 'object' ? item.settings : {}

  // Voice / model / speed
  item.settings.voice = 'audiobook_male_2'
  item.settings.ttsModel = 'speech-2.8-hd'
  item.settings.ttsSpeed = 0.93

  // Music
  item.settings.bgm = 'hg-ambient-1995-norm.mp3'
  item.settings.bgmVolume = 0.14
  item.settings.bgmDuck = true

  // Editorial: photos are tattoo close-ups, not faces.
  const replacements = [
    ['同一张脸', '同一处文身'],
    ['墙上多一张脸', '墙上多一张文身照片'],
  ]
  for (const seg of item.segments) {
    for (const [from, to] of replacements) {
      if (typeof seg.text === 'string' && seg.text.includes(from)) {
        seg.text = seg.text.replaceAll(from, to)
        changed += 1
      }
    }
    for (const shot of seg.shots ?? []) {
      for (const [from, to] of replacements) {
        if (typeof shot.text === 'string' && shot.text.includes(from)) {
          shot.text = shot.text.replaceAll(from, to)
          changed += 1
        }
      }
    }
  }

  item.log = Array.isArray(item.log) ? item.log : []
  item.log.push({
    at: new Date().toISOString(),
    text: '审片修订：audiobook_male_2 / speech-2.8-hd / 语速0.93；加环境BGM；文身照片口径改稿',
  })
  item.updatedAt = new Date().toISOString()
})

const state = await store.read()
const item = state.items.find(row => row.id === ITEM_ID)
console.log(JSON.stringify({
  voice: item.settings.voice,
  ttsModel: item.settings.ttsModel,
  ttsSpeed: item.settings.ttsSpeed,
  bgm: item.settings.bgm,
  bgmVolume: item.settings.bgmVolume,
  bgmDuck: item.settings.bgmDuck,
  textReplacements: changed,
}, null, 2))
