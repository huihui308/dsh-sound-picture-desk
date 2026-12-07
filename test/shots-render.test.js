// 一句一镜的合成回归：四张图、两段音频、每段两句，真跑 ffmpeg 出片。
// 断言的是「每句一个镜头」这条链路：句界 → 无声小镜 → 段内拼 → 套段音频 → 字幕。
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)
const FFMPEG = process.env.PICTURE_DESK_FFMPEG || process.env.STORY_DESK_FFMPEG || 'ffmpeg'
const FFPROBE = process.env.PICTURE_DESK_FFPROBE || process.env.STORY_DESK_FFPROBE || 'ffprobe'
const ITEM_ID = 'bk_shot_render'

async function hasTool(bin) {
  try {
    await run(bin, ['-version'], { timeout: 15_000 })
    return true
  } catch {
    return false
  }
}

test('一句一镜：逐句出镜、段音频套回、字幕按句界', { timeout: 120_000 }, async t => {
  if (!(await hasTool(FFMPEG)) || !(await hasTool(FFPROBE))) {
    t.skip('本机没有 ffmpeg/ffprobe，跳过真机合成')
    return
  }
  const home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-shots-'))
  const saved = { HOME: process.env.HOME, DSH_HOME: process.env.DSH_HOME }
  process.env.HOME = home
  process.env.DSH_HOME = home
  const project = join(home, 'sound-picture-desk', 'projects', ITEM_ID)
  await mkdir(join(project, 'images'), { recursive: true })
  await mkdir(join(project, 'audio'), { recursive: true })
  for (let i = 1; i <= 4; i += 1) {
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
      '-i', `color=c=0x${['334455', '554433', '335544', '443355'][i - 1]}:s=1152x2048:d=1`,
      '-frames:v', '1', join(project, 'images', `s00${Math.ceil(i / 2)}-${i % 2 || 2}.png`)])
  }
  for (let i = 1; i <= 2; i += 1) {
    await run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
      '-i', `sine=frequency=${300 + i * 100}:duration=2`, '-q:a', '6', join(project, 'audio', `s00${i}.mp3`)])
  }
  const now = new Date().toISOString()
  await writeFile(join(home, 'sound-picture-desk', 'state.json'), JSON.stringify({
    version: 1,
    settings: {},
    items: [{
      id: ITEM_ID,
      title: '一句一镜合成测试',
      topic: '测试',
      createdAt: now,
      updatedAt: now,
      log: [],
      settings: {
        shotMode: 'sentence', shotMaxSeconds: 0.6,
        kenBurns: false, burnSubtitles: false, transition: 'none', intro: 'none',
      },
      segments: [1, 2].map(n => ({
        id: `seg_${n}`,
        idx: n - 1,
        text: `第${n}段第一句。第${n}段第二句。`,
        imagePrompt: '',
        audioPath: `audio/s00${n}.mp3`,
        audioSecs: 2,
        imagePath: `images/s00${n}-1.png`,
        shots: [1, 2].map(k => ({
          id: `shot_${n}_${k}`,
          idx: k - 1,
          text: `第${n}段第${k}句。`,
          prompt: `测试画面 ${n}-${k}`,
          imagePath: `images/s00${n}-${k}.png`,
          imageAt: Date.now(),
        })),
      })),
    }],
  }))

  const host = await import('../src/host.js')
  let handler = null
  const webServer = { register: entry => { handler = entry.handler; return () => {} } }
  const connection = { requestRejection: () => 0 }
  const ctx = {
    webServer,
    connection,
    get: name => (name === 'webServer' ? webServer : name === 'connection' ? connection : null),
    effect: fn => {
      const dispose = fn()
      return () => { try { dispose?.() } catch {} }
    },
  }
  host.default.apply(ctx)
  assert.ok(handler)

  const { createServer } = await import('node:http')
  const server = createServer((req, res) => handler(req, res))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}/sound-picture-desk`
  try {
    const started = await fetch(base + '/render', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: ITEM_ID }),
    })
    assert.equal(started.status, 200)
    const { taskOf } = await import('../src/jobs.js')
    const task = taskOf(ITEM_ID)
    assert.ok(task, '没有启动合成任务')
    const result = await task.promise
    assert.equal(result.ok, true, result.error)

    const video = join(project, 'renders', 'video.mp4')
    const { stdout } = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', video])
    const secs = Number(stdout.trim())
    // 2 段 × (2s + 0.25s 尾巴) = 4.5s 左右，量化到整帧
    assert.ok(secs > 4.4 && secs < 4.7, '成片时长不对：' + secs)

    const srt = await readFile(join(project, 'renders', 'video.srt'), 'utf8')
    const cues = srt.trim().split(/\n\n/)
    assert.equal(cues.length, 4, '四句应该有四条字幕')
    assert.match(srt, /第1段第1句。/)
    assert.match(srt, /第2段第2句。/)
    // 第二段的字幕从第一段 span 之后开始，不是从 0 重来
    assert.match(srt, /00:00:02,2/)
    // 每句约 1 秒，上限 0.6 秒会切开；每句至少留下第二个小镜
    for (const dir of ['seg-001', 'seg-002']) {
      const files = await readdir(join(project, 'work', dir))
      const parts = files.filter(name => /^part-\d+-\d+\.mp4$/.test(name))
      assert.ok(parts.length >= 4)
      assert.ok(parts.some(name => name.startsWith('part-1-2.')))
      assert.ok(parts.some(name => name.startsWith('part-2-2.')))
    }
  } finally {
    await new Promise(resolve => server.close(resolve))
    process.env.HOME = saved.HOME
    process.env.DSH_HOME = saved.DSH_HOME
    await rm(home, { recursive: true, force: true })
  }
})
