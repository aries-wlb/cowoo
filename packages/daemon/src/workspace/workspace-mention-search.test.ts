import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { searchMentionPaths } from './workspace-mention-search.js'

it('shows direct children before search, then independently caps nested folder and file matches', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cowoo-mention-paths-'))
  const workspace = { root, mounts: [{ name: 'repo', path: root, isGit: false }] }
  try {
    await mkdir(join(root, 'src'))
    await writeFile(join(root, 'README.md'), '')
    await Promise.all(
      Array.from({ length: 25 }, async (_, i) => {
        await mkdir(join(root, 'src', `match-${i}`))
        await writeFile(join(root, 'src', `match-${i}.ts`), '')
      })
    )
    expect(await searchMentionPaths(workspace, '')).toEqual([
      { kind: 'folder', path: 'repo/src' },
      { kind: 'file', path: 'repo/README.md' }
    ])
    const matches = await searchMentionPaths(workspace, 'match-')
    expect(matches.map((item) => item.kind)).toEqual([
      ...Array(20).fill('folder'),
      ...Array(20).fill('file')
    ])
    expect(matches.every((item) => item.path.startsWith('repo/src/match-'))).toBe(true)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
