import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildExport } from '../src/publish/export.js'

test('发布包：YouTube 视频/缩略图/章节/SRT/copy', async () => {
  const baseDir = await mkdtemp(join(tmpdir(), 'sd-export-yt-'))
  try {
    await mkdir(join(baseDir, 'renders'), { recursive: true })
    await mkdir(join(baseDir, 'covers'), { recursive: true })
    await writeFile(join(baseDir, 'renders', 'v.mp4'), 'fake-video')
    await writeFile(join(baseDir, 'renders', 'v.srt'), '1\n00:00:00,000 --> 00:00:01,000\nhi\n')
    await writeFile(join(baseDir, 'covers', 'yt.png'), 'fake-thumb')
    const result = await buildExport({
      baseDir,
      item: { id: 'item_yt', title: '长片', render: { path: 'renders/v.mp4', secs: 120, srtPath: 'renders/v.srt' } },
      publish: {
        coverYoutube: { path: 'covers/yt.png', width: 1280, height: 720, title: '大字' },
        variants: {
          youtube: { title: 'Long History', description: 'Body text', tags: ['a', 'b', 'c'], alteredContent: true },
        },
      },
      targets: ['youtube'],
      ruleVersion: 'test',
      chapters: [{ title: 'Intro', start: 0 }, { title: '第一章', start: 65 }],
      language: 'en',
    })
    const names = result.files.map(file => file.name)
    assert.ok(names.includes('youtube/video.mp4'))
    assert.ok(names.includes('youtube/thumbnail-1280x720.png'))
    assert.ok(names.includes('youtube/chapters.txt'))
    assert.ok(names.includes('youtube/subtitles.srt'))
    const copy = await readFile(join(result.absDir, 'youtube/copy.md'), 'utf8')
    assert.match(copy, /Chapters/)
    assert.match(copy, /0:00 Intro/)
    assert.match(copy, /1:05 第一章/)
    assert.match(copy, /AI-generated/)
    const chapters = await readFile(join(result.absDir, 'youtube/chapters.txt'), 'utf8')
    assert.match(chapters, /1:05 第一章/)
    const readme = await readFile(join(result.absDir, 'README.md'), 'utf8')
    assert.match(readme, /thumbnail-1280x720/)
    assert.match(readme, /Altered content/)
  } finally {
    await rm(baseDir, { recursive: true, force: true })
  }
})

test('发布包：X thread 分段、置顶评论 comment.md 与发布后清单', async () => {
  const baseDir = await mkdtemp(join(tmpdir(), 'sd-export-'))
  try {
    await mkdir(join(baseDir, 'renders'), { recursive: true })
    await mkdir(join(baseDir, 'covers'), { recursive: true })
    await mkdir(join(baseDir, 'clips'), { recursive: true })
    await writeFile(join(baseDir, 'renders', 'v.mp4'), 'fake-video')
    await writeFile(join(baseDir, 'covers', '01.png'), 'fake-cover')
    await writeFile(join(baseDir, 'covers', '02.png'), 'fake-card')
    await writeFile(join(baseDir, 'clips', 'x-main-60s.mp4'), 'fake-clip')
    const result = await buildExport({
      baseDir,
      item: { id: 'item_export', title: '测试项目', render: { path: 'renders/v.mp4', secs: 30 } },
      publish: {
        cover: null,
        variants: {
          x: { text: '主帖', posts: ['主帖', '回复一'] },
          xiaohongshu: { title: '标题', body: '正文提到置顶评论', tags: ['唐朝'], comment: '装法见评论' },
        },
        clip: { path: 'clips/x-main-60s.mp4', start: 0, secs: 60 },
        cards: [
          { path: 'covers/01.png', title: '封面', kind: 'cover' },
          { path: 'covers/02.png', title: '第一幕', kind: 'segment' },
        ],
      },
      targets: ['xiaohongshu', 'x'],
      ruleVersion: 'test',
    })
    const names = result.files.map(file => file.name)
    assert.ok(names.includes('xiaohongshu/comment.md'))
    assert.ok(names.includes('xiaohongshu/cards/01.png'))
    assert.ok(names.includes('x/video-60s.mp4'))
    const xCopy = await readFile(join(result.absDir, 'x/copy.md'), 'utf8')
    assert.match(xCopy, /【主帖】/)
    assert.match(xCopy, /【回复 1】/)
    const comment = await readFile(join(result.absDir, 'xiaohongshu/comment.md'), 'utf8')
    assert.equal(comment, '装法见评论\n')
    const checklist = await readFile(join(result.absDir, 'checklist.md'), 'utf8')
    assert.match(checklist, /发布后/)
    assert.match(checklist, /置顶/)
    assert.match(checklist, /cards\/01/)   // 图文卡片顺序
    assert.match(checklist, /video-60s/)  // X 主帖切片
    // 有切片时 README 不能让用户先上传全片：主帖切片步骤必须在全片之前
    const readme = await readFile(join(result.absDir, 'README.md'), 'utf8')
    const lines = readme.split('\n')
    const clipStep = lines.findIndex(line => line.includes('主帖上传 x/video-60s.mp4'))
    assert.ok(clipStep >= 0, readme)
    assert.ok(!lines.some(line => /^\d+\. 上传 x\/video\.mp4$/.test(line)), '有切片时不应有独立的先传全片步骤')
    assert.match(lines[clipStep], /回复 1 上传 x\/video\.mp4（全片）/)
  } finally {
    await rm(baseDir, { recursive: true, force: true })
  }
})

test('发布包：小红书用竖版派生片，YouTube/B站仍用横屏母版', async () => {
  const baseDir = await mkdtemp(join(tmpdir(), 'sd-export-vertical-'))
  try {
    await mkdir(join(baseDir, 'renders'), { recursive: true })
    await writeFile(join(baseDir, 'renders', 'master.mp4'), 'master-video')
    await writeFile(join(baseDir, 'renders', 'vertical.mp4'), 'vertical-video')
    const result = await buildExport({
      baseDir,
      item: { id: 'item_vertical', title: '横屏长片', render: { path: 'renders/master.mp4', secs: 600 } },
      publish: {
        vertical: { path: 'renders/vertical.mp4', width: 1080, height: 1920, secs: 600, bytes: 13 },
        variants: {
          xiaohongshu: { title: '标题', body: '正文', tags: ['历史'] },
          youtube: { title: 'T', description: 'B', tags: ['a'] },
          bilibili: { title: 'B', description: 'D', tags: ['a'] },
        },
      },
      targets: ['xiaohongshu', 'youtube', 'bilibili'],
      ruleVersion: 'test',
    })
    const xhsVideo = await readFile(join(result.absDir, 'xiaohongshu/video.mp4'), 'utf8')
    const ytVideo = await readFile(join(result.absDir, 'youtube/video.mp4'), 'utf8')
    const biliVideo = await readFile(join(result.absDir, 'bilibili/video.mp4'), 'utf8')
    assert.equal(xhsVideo, 'vertical-video')
    assert.equal(ytVideo, 'master-video')
    assert.equal(biliVideo, 'master-video')
    const readme = await readFile(join(result.absDir, 'README.md'), 'utf8')
    assert.match(readme, /1080×1920 竖版/)
    const checklist = await readFile(join(result.absDir, 'checklist.md'), 'utf8')
    assert.match(checklist, /1080×1920 竖版/)
  } finally {
    await rm(baseDir, { recursive: true, force: true })
  }
})

test('发布包：小红书封面缺失时不能拿 B站封面冒充，checklist 也不指向不存在的封面', async () => {
  const baseDir = await mkdtemp(join(tmpdir(), 'sd-export-cover-flags-'))
  try {
    await mkdir(join(baseDir, 'renders'), { recursive: true })
    await mkdir(join(baseDir, 'covers'), { recursive: true })
    await writeFile(join(baseDir, 'renders', 'v.mp4'), 'fake-video')
    await writeFile(join(baseDir, 'covers', 'bili.png'), 'fake-bili-cover')
    const result = await buildExport({
      baseDir,
      item: { id: 'item_cover_flags', title: '封面标志', render: { path: 'renders/v.mp4', secs: 60 } },
      publish: {
        cover: null,
        coverBilibili: { path: 'covers/bili.png', width: 1200, height: 900, title: 'B站封面' },
        variants: {
          xiaohongshu: { title: '标题', body: '正文', tags: ['历史'] },
          bilibili: { title: 'B站标题', description: 'B站简介', tags: ['历史', '案件', '刑侦'] },
        },
      },
      targets: ['xiaohongshu', 'bilibili'],
      ruleVersion: 'test',
    })
    const readme = await readFile(join(result.absDir, 'README.md'), 'utf8')
    assert.ok(!readme.includes('xiaohongshu/cover-1080x1440.png'), readme)
    assert.match(readme, /bilibili\/cover-1200x900\.png/)
    assert.ok(!readme.includes('封面：本包未包含'), '有 B站封面时不能再说本包未包含封面')
    const checklist = await readFile(join(result.absDir, 'checklist.md'), 'utf8')
    assert.match(checklist, /bilibili\/cover-1200x900|封面用 cover-1200x900/)
  } finally {
    await rm(baseDir, { recursive: true, force: true })
  }
})
