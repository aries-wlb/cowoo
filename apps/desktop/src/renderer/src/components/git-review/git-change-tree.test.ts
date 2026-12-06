import type { GitStatusFile } from '@cowoo/shared'
import { describe, expect, it } from 'vitest'
import { buildCompactChangeTree, collectFolderFiles } from './git-change-tree'

function file(path: string, status: GitStatusFile['status'] = 'modified'): GitStatusFile {
  return { path, status, section: 'unstaged', additions: 1, deletions: 0 }
}

describe('buildCompactChangeTree', () => {
  it('compresses single-child folder chains and preserves multi-branch directories', () => {
    const tree = buildCompactChangeTree([
      file('apps/draft-service/controller/lvve.ts', 'modified'),
      file('apps/draft-service/service/a.ts', 'untracked'),
      file('apps/draft-service/service/b.ts', 'untracked'),
      file('packages/core/video/src/index.ts', 'modified'),
      file('README.md', 'modified')
    ])

    expect(tree).toHaveLength(3)
    const apps = tree[0]!
    expect(apps.kind).toBe('folder')
    if (apps.kind === 'folder') {
      expect(apps.segments).toEqual(['apps', 'draft-service'])
      expect(apps.path).toBe('apps/draft-service')
      expect(
        apps.children.map((c) => (c.kind === 'folder' ? c.segments.join('/') : c.name))
      ).toEqual(['controller', 'service'])
      expect(collectFolderFiles(apps).map((f) => f.path)).toEqual([
        'apps/draft-service/controller/lvve.ts',
        'apps/draft-service/service/a.ts',
        'apps/draft-service/service/b.ts'
      ])
    }

    const core = tree[1]!
    expect(core.kind).toBe('folder')
    if (core.kind === 'folder') {
      expect(core.segments).toEqual(['packages', 'core', 'video', 'src'])
      expect(core.path).toBe('packages/core/video/src')
      expect(collectFolderFiles(core).map((f) => f.path)).toEqual([
        'packages/core/video/src/index.ts'
      ])
    }

    expect(tree[2]?.kind).toBe('file')
  })
})
