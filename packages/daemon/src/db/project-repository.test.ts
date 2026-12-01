import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resolveCowooPaths } from '../paths/cowoo-paths.js'
import { CowooDatabase } from './cowoo-database.js'
import { ProjectRepository } from './project-repository.js'

const tempDirs: string[] = []

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

describe('ProjectRepository', () => {
  it('creates, fetches by id, and updates projects cleanly inside transactions', () => {
    const root = mkdtempSync(join(tmpdir(), 'cowoo-repo-test-'))
    tempDirs.push(root)
    const repoA = join(root, 'frontend')
    const repoB = join(root, 'backend')
    mkdirSync(repoA, { recursive: true })
    mkdirSync(join(repoB, '.git'), { recursive: true })

    const paths = resolveCowooPaths(join(root, '.cowoo'))
    const db = new CowooDatabase(paths.dbFile)
    try {
      const repo = new ProjectRepository(db.db, paths)
      const created = repo.createProject({
        name: 'beasy',
        repoPaths: [repoA],
        defaultWorkspaceMode: 'local'
      })

      expect(repo.getProjectById(created.id)?.name).toBe('beasy')
      expect(repo.listProjectAgents(created.id).map((a) => a.name)).toEqual(['Cowoo'])
      expect(existsSync(join(paths.projectsDir, created.id, 'workspace', 'frontend'))).toBe(true)

      const updated = repo.updateProject(created.id, {
        name: 'beasy-v2',
        repoPaths: [repoA, repoB],
        defaultWorkspaceMode: 'worktree'
      })
      expect(updated?.defaultWorkspaceMode).toBe('worktree')
      expect(updated?.repos.map((r) => ({ name: r.name, isGit: r.isGit }))).toEqual([
        { name: 'frontend', isGit: false },
        { name: 'backend', isGit: true }
      ])
      expect(existsSync(join(paths.projectsDir, created.id, 'workspace', 'backend'))).toBe(true)
    } finally {
      db.close()
    }
  })
})
