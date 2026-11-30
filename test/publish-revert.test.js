import test from 'node:test'
import assert from 'node:assert/strict'
import { revisionCoverRollback } from '../src/host.js'

test('标题修订回滚时，自动封面按旧标题重画', () => {
  const publish = {
    cover: { path: 'covers/xhs.png', title: '改后的标题', textSource: 'auto' },
  }
  const revision = {
    scope: ['title'],
    before: { title: '原来的标题' },
  }
  assert.deepEqual(revisionCoverRollback(publish, revision), {
    title: '原来的标题',
    textSource: 'auto',
  })
})

test('封面大字被手工定过时不跟随标题回滚', () => {
  const publish = {
    cover: { path: 'covers/xhs.png', title: '手工封面字', textSource: 'manual' },
  }
  const revision = {
    scope: ['title'],
    before: { title: '原来的标题' },
  }
  assert.equal(revisionCoverRollback(publish, revision), null)
})

test('封面大字修订回滚恢复旧大字；没有封面时不凭空生成', () => {
  const revision = {
    scope: ['coverText'],
    before: { coverText: '旧大字' },
  }
  assert.deepEqual(
    revisionCoverRollback({ cover: { path: 'covers/xhs.png', textSource: 'auto' } }, revision),
    { title: '旧大字', textSource: 'manual' },
  )
  assert.equal(revisionCoverRollback({}, revision), null)
})
