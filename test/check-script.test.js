// scripts/check.js 的命令行回归：参数解析、退出码、空项目和大 JSON 管道输出。
// 这些行为在 argv 解析、process.exitCode 和 stdout 刷盘里，直接调 check.js 导出的函数覆盖不到，
// 所以真起子进程（HOME / DSH_HOME 指到临时目录，别碰真实用户目录）。
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('../scripts/check.js', import.meta.url))

let home = ''

before(async () => {
  home = await mkdtemp(join(tmpdir(), 'sound-picture-desk-check-'))
})

after(async () => {
  if (home) await rm(home, { recursive: true, force: true })
})

/** 用隔离的 HOME / DSH_HOME 跑一次 CLI，返回退出码与两路输出。 */
function run(args, dir = home) {
  return new Promise(resolve => {
    execFile(process.execPath, [SCRIPT, ...args], {
      env: { ...process.env, HOME: dir, DSH_HOME: dir },
      maxBuffer: 16 * 1024 * 1024,
    }, (err, stdout, stderr) => {
      resolve({ code: err ? Number(err.code ?? 1) : 0, stdout, stderr })
    })
  })
}

test('scripts/check.js -h 输出用法并以 0 退出（-h 不能被当成项目查询串）', async () => {
  for (const flag of ['-h', '--help']) {
    const res = await run([flag])
    assert.equal(res.code, 0, flag)
    assert.match(res.stdout, /^用法：node scripts\/check\.js/)
    assert.equal(res.stderr, '', flag)
  }
})

test('--all 在没有任何项目时是空状态：中文提示、退出 0', async () => {
  const res = await run(['--all'])
  assert.equal(res.code, 0)
  assert.match(res.stdout, /现在还没有项目/)
  assert.doesNotMatch(res.stdout, /undefined/)
  assert.equal(res.stderr, '')
})

test('--all --json 在没有任何项目时输出合法空结果、退出 0', async () => {
  const res = await run(['--all', '--json'])
  assert.equal(res.code, 0)
  const payload = JSON.parse(res.stdout)
  assert.deepEqual(payload, { ok: true, strict: false, results: [] })
  assert.equal(res.stderr, '')
})

test('带 query 但没匹配到项目：仍按用法错误退出 2', async () => {
  const res = await run(['绝不存在的项目'])
  assert.equal(res.code, 2)
  assert.match(res.stderr, /没找到匹配「绝不存在的项目」的项目/)
})

test('未知参数仍被拒绝：退出 2 并指出参数名', async () => {
  const res = await run(['--foo'])
  assert.equal(res.code, 2)
  assert.match(res.stderr, /未知参数：--foo/)
})

test('--all --json 管道输出不会被 process.exit 截断（大 JSON 也要能解析）', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sound-picture-desk-check-big-'))
  try {
    // 20 个项目 × 30 段：空音频/空画面的短句会产出大量提醒，JSON 远超管道默认 64KB 缓冲
    const items = Array.from({ length: 20 }, (_, n) => ({
      id: `bk_big_${n}`,
      title: `体检大输出 ${n}`,
      topic: '测试',
      rawText: '材料',
      targetMinutes: 3,
      settings: {},
      render: null,
      segments: Array.from({ length: 30 }, (__, i) => ({
        id: `seg_${i}`, idx: i, text: '短句。', imagePrompt: '', audioPath: null, audioSecs: 0, imagePath: null,
      })),
    }))
    await mkdir(join(dir, 'sound-picture-desk'), { recursive: true })
    await writeFile(join(dir, 'sound-picture-desk', 'state.json'),
      JSON.stringify({ version: 1, settings: {}, items }, null, 2))

    const res = await run(['--all', '--json'], dir)
    // 有提醒但没错误：退出 0；关键是被截断时 JSON.parse 会直接失败
    assert.equal(res.code, 0)
    assert.ok(Buffer.byteLength(res.stdout) > 64 * 1024, '样本输出应超过 64KB 管道缓冲')
    const payload = JSON.parse(res.stdout)
    assert.equal(payload.results.length, 20)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
