// 故事层 HTTP 路由：审核闸门、派生放行、故事视图。
// 每个用例都从一份干净的 state 出发：中间态直接改写 state.json 会让上一个用例的
// 判据污染下一个（例如删掉竖版图之后，后面所有用例都会 409）。
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let home = ''
let server = null
let base = ''
const savedEnv = {}

function postJson(path, body) {
  return fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

async function readState() {
  const res = await fetch(base + '/state')
  assert.equal(res.status, 200)
  return res.json()
}

/**
 * 一份完整的母版 fixture：8 章、每章一段、每段一句、横版图与竖版图都齐。
 * 章节数和章节秒数按真实长解说走（8 × 90 秒 = 12 分钟），切断测试才有意义。
 */
function fixtureState({ approved = false, dropVerticalOf = '', masterRender = false, variants = [] } = {}) {
  const chapters = Array.from({ length: 8 }, (_, index) => ({
    title: `第${index + 1}章 雪夜`,
    seconds: 90,
    beats: [],
  }))
  const segments = chapters.map((chapter, index) => {
    const shots = [{
      id: `sh_${index}`,
      idx: 0,
      text: `第${index + 1}句旁白。`,
      prompt: '冷蓝雨夜里，一个人站在案卷桌前。',
      imagePath: `images/s00${index + 1}-1.png`,
      verticalImagePath: dropVerticalOf === chapter.title ? '' : `images/v-s00${index + 1}-1.png`,
    }]
    return {
      id: `seg_${index}`,
      idx: index,
      chapter: chapter.title,
      text: `第${index + 1}段旁白。`,
      shots,
    }
  })
  return {
    version: 1,
    settings: {},
    items: [{
      id: 'bk_master',
      title: '十一号尸体',
      topic: '十一号尸体：1995鹤岗"1·28"特大持枪抢劫案',
      language: 'zh',
      format: 'long',
      seriesId: 'sr_1',
      settings: {
        width: 1920, height: 1080, imageWidth: 2048, imageHeight: 1152,
        segmentSeconds: 90, format: 'long', shotMode: 'sentence',
      },
      outline: { coldOpen: { title: '冷开场', seconds: 25, beats: [] }, chapters },
      segments,
      anchors: [],
      // 「母版有成片」的判据：render.path 非空就算导出过
      ...(masterRender ? { render: { path: 'renders/video.mp4', at: '2026-12-08T00:00:00.000Z' } } : {}),
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    }, ...variants],
    ideas: [],
    series: [{
      id: 'sr_1', groupId: 'gr_1', name: '案发之后｜B站完整版', platform: 'bilibili',
      language: 'zh', format: 'long', targetMinutes: 12, structure: 'entireHistory',
      segmentSeconds: 90, visualStyle: 'flatExplain', width: 1920, height: 1080,
      createdAt: '', updatedAt: '',
    }],
    groups: [{ id: 'gr_1', name: '案发之后', brief: '鹤岗 1·28 大案', motif: '冷蓝雨夜', createdAt: '', updatedAt: '' }],
    // 已过审的故事：migrate 会保留它，不会因为母版已认领而再生成一条
    stories: approved
      ? [{
        id: 'st_master', groupId: 'gr_1', title: '十一号尸体', brief: '', motif: '冷蓝雨夜',
        masterId: 'bk_master', approvedAt: '2026-12-09T00:00:00.000Z',
        createdAt: '', updatedAt: '',
      }]
      : [],
  }
}

let stateStamp = 0

async function writeState(state = fixtureState()) {
  // 上一个用例留下的 publish.json 会污染下一个用例的平台状态，先清干净
  await rm(join(home, 'sound-picture-desk', 'projects'), { recursive: true, force: true })
  const file = join(home, 'sound-picture-desk', 'state.json')
  await writeFile(file, JSON.stringify(state))
  // store 按 mtime 判断「文件没变就用内存里的」，而 ext4 同一刻度内的两次写 mtime 相同，
  // 直接读会拿到上一个用例的状态；每次写都推一个不同的 mtime，逼缓存失效。
  stateStamp += 1
  const at = new Date(Date.now() + stateStamp * 1000)
  await utimes(file, at, at)
}

/** 直接写某个项目的 publish.json，路径口径和 store.publishFile 一致。 */
async function writePublish(itemId, data) {
  const dir = join(home, 'sound-picture-desk', 'projects', itemId)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'publish.json'), JSON.stringify(data))
}

/** 一条已出片的小红书变体：storyId 指向 fixture 的 st_master，migrate 认领它、不再重分桶。 */
function xhsVariant(id, index) {
  return {
    id,
    title: `十一号尸体 · 竖版第${index}集`,
    topic: '十一号尸体：1995鹤岗"1·28"特大持枪抢劫案',
    language: 'zh',
    format: 'short',
    storyId: 'st_master',
    variantPlatform: 'xiaohongshu',
    derivedFrom: 'bk_master',
    settings: {
      width: 1080, height: 1920, imageWidth: 1152, imageHeight: 2048,
      segmentSeconds: 20, format: 'short', shotMode: 'sentence',
    },
    segments: [],
    render: { path: `renders/v${index}.mp4`, at: '2026-12-08T00:00:00.000Z' },
    createdAt: '2026-12-03T00:00:00.000Z',
    updatedAt: '2026-12-04T00:00:00.000Z',
  }
}

/** 拉一次 POST /story，直接拿响应体。 */
async function storyList() {
  const res = await postJson('/story', { op: 'list' })
  assert.equal(res.status, 200)
  return res.json()
}

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-story-'))
  savedEnv.HOME = process.env.HOME
  savedEnv.DSH_HOME = process.env.DSH_HOME
  process.env.HOME = home
  process.env.DSH_HOME = home
  await mkdir(join(home, 'sound-picture-desk'), { recursive: true })
  await writeState()
  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const ctx = {
    webServer,
    connection,
    get: name => (name === 'connection' ? connection : null),
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
  server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
})

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve))
  if (home) await rm(home, { recursive: true, force: true })
  for (const key of ['HOME', 'DSH_HOME']) {
    if (savedEnv[key] === undefined) delete process.env[key]
    else process.env[key] = savedEnv[key]
  }
})

test('GET /state 带出故事层：母版自动归组，母版选中文横屏长解说', async () => {
  await writeState()
  const state = await readState()
  assert.equal(state.stories.length, 1)
  const story = state.stories[0]
  assert.equal(story.title, '十一号尸体')
  assert.equal(story.groupId, 'gr_1')
  assert.equal(story.masterId, 'bk_master')
  const master = state.items.find(row => row.id === 'bk_master')
  assert.equal(master.storyId, story.id)
})

test('母版判据齐了才能过审：缺竖版图就不放行', async () => {
  await writeState(fixtureState({ dropVerticalOf: '第3章 雪夜' }))
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'approve', id: story.id })
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.equal(body.error, '母版还没到能派生的状态')
  const images = body.review.rows.find(row => row.id === 'images')
  assert.equal(images.ok, false)
  assert.match(images.detail, /竖版图还缺 1 张/)
})

test('判据齐了就能过审，并记下时间戳', async () => {
  await writeState()
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'approve', id: story.id })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(body.story.approvedAt)
  assert.equal(body.review.ok, true)
})

test('未过审不许派生', async () => {
  await writeState()
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'derive', id: story.id, platform: 'xiaohongshu' })
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.match(body.error, /母版还没过审/)
})

test('过审后可以派生竖版：12 分钟按章切成两集，图复制自母版的竖版图', async () => {
  await writeState(fixtureState({ approved: true }))
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'derive', id: story.id, platform: 'xiaohongshu' })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.ids.length, 2)

  const next = await readState()
  const variants = next.items.filter(row => row.storyId === story.id && row.id !== 'bk_master')
  assert.equal(variants.length, 2)
  // 8 章按 6 分钟上限切：前 4 章一集、后 4 章一集
  for (const item of variants) {
    assert.equal(item.variantPlatform, 'xiaohongshu')
    assert.equal(item.derivedFrom, 'bk_master')
    assert.equal(item.settings.width, 1080)
    assert.equal(item.settings.height, 1920)
    assert.equal(item.segments.length, 4)
    for (const seg of item.segments) {
      for (const shot of seg.shots) {
        assert.match(shot.imagePath, /^images\/v-/)
      }
    }
  }
})

test('POST /story view 返回母版卡与四格平台矩阵', async () => {
  await writeState(fixtureState({ approved: true }))
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'view', id: story.id })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.story.title, '十一号尸体')
  assert.equal(body.story.master.id, 'bk_master')
  assert.equal(body.story.review.ok, true)
  for (const platform of ['bilibili', 'youtube', 'xiaohongshu', 'x']) {
    assert.ok(body.story.platforms[platform], `缺 ${platform} 格`)
  }
  assert.equal(body.story.platforms.bilibili.mode, '母版直出')
  assert.equal(body.story.platforms.youtube.mode, '英文派生')
  assert.equal(body.story.platforms.xiaohongshu.mode, '竖版 · 切断')
})

test('list 的 states：母版没过审，四个平台一律「待派生」', async () => {
  await writeState()
  const list = await storyList()
  const states = list.states[list.stories[0].id]
  assert.ok(states, 'list 响应缺 states')
  for (const platform of ['bilibili', 'youtube', 'xiaohongshu', 'x']) {
    assert.equal(states[platform].status, 'gated', `${platform} 没闸住`)
    assert.equal(states[platform].label, '待派生')
    assert.equal(states[platform].count, 0)
  }
})

test('list 的 states：母版有成片没发布 → B站「待导出」；写发布记录后变「已发布」并带日期', async () => {
  await writeState(fixtureState({ approved: true, masterRender: true }))
  const list = await storyList()
  const id = list.stories[0].id
  assert.equal(list.states[id].bilibili.status, 'exported')
  assert.equal(list.states[id].bilibili.label, '待导出')

  await writePublish('bk_master', {
    records: [{ platform: 'bilibili', status: 'published', at: '2026-12-05T08:00:00.000Z' }],
  })
  const after = await storyList()
  assert.equal(after.states[id].bilibili.status, 'published')
  assert.equal(after.states[id].bilibili.label, '已发布')
  // 日期只取 MM-DD，界面不用再截
  assert.equal(after.states[id].bilibili.date, '12-05')
})

test('list 的 states：两个已出片的小红书变体 →「2 集」；没变体的 YouTube 是「未做」', async () => {
  await writeState(fixtureState({
    approved: true,
    variants: [xhsVariant('bk_xhs_1', 1), xhsVariant('bk_xhs_2', 2)],
  }))
  const list = await storyList()
  const states = list.states[list.stories[0].id]
  assert.equal(states.xiaohongshu.status, 'ready')
  assert.equal(states.xiaohongshu.label, '2 集')
  assert.equal(states.xiaohongshu.count, 2)
  assert.equal(states.youtube.status, 'idle')
  assert.equal(states.youtube.label, '未做')
  assert.equal(states.youtube.count, 0)
  // 小红书全有成片但没切片：X 格给「待切片」
  assert.equal(states.x.status, 'ready')
  assert.equal(states.x.label, '待切片')
})

test('view：B站 episodes 母版排第一，封面按分镜取，有文案时 copy 非空', async () => {
  await writeState(fixtureState({ approved: true, masterRender: true }))
  await writePublish('bk_master', {
    variants: { bilibili: { title: '十一号尸体', description: '1995 鹤岗 1·28 大案纪实，八章长解说。' } },
  })
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'view', id: story.id })
  assert.equal(res.status, 200)
  const view = (await res.json()).story

  // B站 = 母版直出：第一格就是母版本身，规格也跟着是母版的 16:9 中文
  assert.equal(view.platforms.bilibili.episodes[0].id, 'bk_master')
  assert.equal(view.platforms.bilibili.specs[0].width, 1920)
  assert.equal(view.platforms.bilibili.specs[0].height, 1080)
  assert.equal(view.platforms.bilibili.specs[0].language, 'zh')

  // 封面取第一张有图的分镜，不再读不存在的 master.verticalCover
  assert.equal(view.master.horizontalCover, 'images/s001-1.png')
  assert.equal(view.master.verticalCover, 'images/v-s001-1.png')

  // 文案摘录 = 第一格成片的 publish 文案，截 100 字；没有文案的平台给空串
  assert.ok(view.platforms.bilibili.copy)
  assert.ok(view.platforms.bilibili.copy.length <= 100)
  assert.equal(view.platforms.youtube.copy, '')
  // 状态四件套和 list 的 states 同一套规则
  assert.equal(view.platforms.bilibili.status, 'exported')
  assert.equal(view.platforms.bilibili.label, '待导出')
})

test('create：缺 groupId 回 400，母版被别的故事认领回 409，重名仍回 409', async () => {
  await writeState(fixtureState({ approved: true }))
  const noGroup = await postJson('/story', { op: 'create', story: { title: '新故事' } })
  assert.equal(noGroup.status, 400)
  assert.match((await noGroup.json()).error, /题目|系列/)

  // bk_master 已经是 st_master 的母版
  const claimed = await postJson('/story', {
    op: 'create', story: { title: '新故事', groupId: 'gr_1', masterId: 'bk_master' },
  })
  assert.equal(claimed.status, 409)

  const missing = await postJson('/story', {
    op: 'create', story: { title: '新故事', groupId: 'gr_1', masterId: 'bk_missing' },
  })
  assert.equal(missing.status, 409)

  const dup = await postJson('/story', { op: 'create', story: { title: '十一号尸体', groupId: 'gr_1' } })
  assert.equal(dup.status, 409)
})

test('create：不给母版就现开一个最小项目，storyId 与通道都挂好', async () => {
  await writeState(fixtureState({ approved: true }))
  const res = await postJson('/story', { op: 'create', story: { title: '新故事', groupId: 'gr_1' } })
  assert.equal(res.status, 200)
  const body = await res.json()
  const masterId = body.story.masterId
  assert.ok(masterId, '新建故事没给母版 id')

  const state = await readState()
  const master = state.items.find(row => row.id === masterId)
  assert.ok(master, '母版项目没落盘')
  assert.equal(master.storyId, body.story.id)
  // gr_1 有一条通道 sr_1，新母版要挂上去
  assert.equal(master.seriesId, 'sr_1')
  assert.equal(master.title, '新故事')
  assert.deepEqual(master.segments, [])
  assert.equal(state.stories.find(row => row.id === body.story.id)?.masterId, masterId)
})

test('母版进回收站：故事和过审时间都留着，还原后原样回来', async () => {
  await writeState(fixtureState({ approved: true, variants: [xhsVariant('bk_xhs_1', 1)] }))
  const story = (await readState()).stories[0]
  assert.ok(story.approvedAt, '夹具本身是过审的')

  const removed = await postJson('/remove', { id: 'bk_master' })
  assert.equal(removed.status, 200)

  // 软删只是打时间戳：migrate 不能在这一次读里把故事（含 approvedAt）丢掉，
  // 否则还原回来只剩一条空故事，四个平台全部退回「待派生」
  const trashed = await readState()
  const kept = trashed.stories.find(row => row.id === story.id)
  assert.ok(kept, '母版在回收站里时故事不能被丢掉')
  assert.equal(kept.approvedAt, story.approvedAt, '过审时间要原样留着')
  const variant = trashed.items.find(row => row.id === 'bk_xhs_1')
  assert.equal(variant?.storyId, story.id, '同批变体不能掉出故事、散进主页未归组')

  const restored = await postJson('/trash-restore', { id: 'bk_master' })
  assert.equal(restored.status, 200)
  const after = await readState()
  assert.equal(after.stories.find(row => row.id === story.id)?.approvedAt, story.approvedAt)
  assert.equal(after.items.find(row => row.id === 'bk_master')?.storyId, story.id)
})

test('create：客户端顺手传 approvedAt 也不生效，新故事一律待审', async () => {
  await writeState(fixtureState({ approved: true }))
  const res = await postJson('/story', {
    op: 'create',
    story: { title: '偷渡过审', groupId: 'gr_1', approvedAt: '2026-12-09T00:00:00.000Z' },
  })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.story.approvedAt, '', '过审只能走 op:approve，create 不认这个字段')
})

test('derive：同平台已经派生过就 409，不再整套复制一份', async () => {
  await writeState(fixtureState({ approved: true }))
  const story = (await readState()).stories[0]
  const first = await postJson('/story', { op: 'derive', id: story.id, platform: 'xiaohongshu' })
  assert.equal(first.status, 200)
  assert.equal((await first.json()).ids.length, 2)

  const again = await postJson('/story', { op: 'derive', id: story.id, platform: 'xiaohongshu' })
  assert.equal(again.status, 409)
  assert.match((await again.json()).error, /已经派生过/)
  const state = await readState()
  const variants = state.items.filter(row => row.storyId === story.id && row.id !== 'bk_master')
  assert.equal(variants.length, 2, '重复点派生不该让 2 集变 4 集')
})

test('derive：B站是母版直出，派生直接 409 说人话', async () => {
  await writeState(fixtureState({ approved: true }))
  const story = (await readState()).stories[0]
  const res = await postJson('/story', { op: 'derive', id: story.id, platform: 'bilibili' })
  assert.equal(res.status, 409)
  assert.match((await res.json()).error, /母版直出/)
})

test('list 的 states：小红书变体切过片 → X「已切片」', async () => {
  await writeState(fixtureState({ approved: true, variants: [xhsVariant('bk_xhs_1', 1)] }))
  await writePublish('bk_xhs_1', { clip: { path: 'clips/x.mp4', start: 0, secs: 60 } })
  const list = await storyList()
  const states = list.states[list.stories[0].id]
  assert.equal(states.x.status, 'exported')
  assert.equal(states.x.label, '已切片')
  // X 的切片挂在小红书版本上，小红书自己那一格还是「待导出」
  assert.equal(states.xiaohongshu.status, 'exported')
  assert.equal(states.xiaohongshu.label, '待导出')
})
