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
  it('reuses the direct thread for a project member and keeps relay disabled', () => {
    const root = mkdtempSync(join(tmpdir(), 'cowoo-direct-'))
    tempDirs.push(root)
    const paths = resolveCowooPaths(join(root, '.cowoo'))
    const db = new CowooDatabase(paths.dbFile)
    try {
      const repo = new ProjectRepository(db.db, paths)
      const project = repo.createProject({
        name: 'Demo',
        repoPaths: [],
        defaultWorkspaceMode: 'local'
      })
      const [agent] = repo.listProjectAgents(project.id)
      const thread = repo.getOrCreateDirectThread(project.id, agent!.id)!
      expect(thread.directAgentId).toBe(agent!.id)
      expect(repo.getOrCreateDirectThread(project.id, agent!.id)?.id).toBe(thread.id)
      expect(repo.getOrCreateDirectThread('other', agent!.id)).toBeNull()
      expect(repo.deleteTaskThread(thread.id)).toBe(false)
      expect(repo.updateThread(thread.id, { autoRelay: true })?.autoRelay).toBe(false)
    } finally {
      db.close()
    }
  })

  it('persists pin order and cascades deletion only to the selected task history', () => {
    const db = new CowooDatabase(':memory:')
    try {
      const repo = new ProjectRepository(db.db, resolveCowooPaths())
      db.db.exec("INSERT INTO projects VALUES ('p', 'Demo', '[]', 'local', 1, 1)")
      const task = repo.createThread({ projectId: 'p', autoRelay: true })
      const other = repo.createThread({ projectId: 'p', autoRelay: true })
      expect(task.pinned).toBe(false)
      repo.updateThread(task.id, { pinned: true })
      repo.updateThread(other.id, { title: 'Another task' })
      expect(repo.listProjectThreads('p')[0]).toMatchObject({ id: task.id, pinned: true })
      expect(repo.updateThread(task.id, { pinned: false })?.pinned).toBe(false)
      db.db
        .prepare(
          "INSERT INTO messages (id, thread_id, sender_type, created_at) VALUES ('m', ?, 'user', 1)"
        )
        .run(task.id)
      db.db.exec("UPDATE messages SET status = 'streaming' WHERE id = 'm'")
      expect(repo.deleteTaskThread(task.id)).toBe(false)
      db.db.exec("UPDATE messages SET status = 'done' WHERE id = 'm'")
      expect(repo.deleteTaskThread(task.id)).toBe(true)
      expect(db.db.prepare("SELECT id FROM messages WHERE id = 'm'").get()).toBeUndefined()
      expect(repo.listProjectThreads('p').map((thread) => thread.id)).toEqual([other.id])
    } finally {
      db.close()
    }
  })

  it('lets only the first addressed session replace a provisional title and preserves explicit titles', () => {
    const db = new CowooDatabase(':memory:')
    try {
      const repo = new ProjectRepository(db.db, resolveCowooPaths())
      db.db.exec("INSERT INTO projects VALUES ('p', 'Demo', '[]', 'local', 1, 1)")
      const thread = repo.createThread({ projectId: 'p', autoRelay: true })
      expect(thread.title).toBe('New Thread')
      db.db
        .prepare(`INSERT INTO messages (id, thread_id, sender_type, target_agent_id, content, created_at)
        VALUES ('m', ?, 'user', 'first', 'Fix startup', 1)`)
        .run(thread.id)
      expect(repo.applyThreadTitle(thread.id, 'Fix\nstartup', 'first')).toBeNull()
      expect(repo.getThreadById(thread.id)?.title).toBe('New Thread')
      db.db
        .prepare("UPDATE threads SET title_source = 'prompt', title = 'Fix startup' WHERE id = ?")
        .run(thread.id)
      expect(repo.applyThreadTitle(thread.id, 'Handoff', 'second')).toBeNull()
      expect(repo.applyThreadTitle(thread.id, 'Desktop startup', 'first')?.title).toBe(
        'Desktop startup'
      )
      expect(repo.applyThreadTitle(thread.id, 'Another summary', 'first')).toBeNull()
      repo.updateThread(thread.id, { title: 'General' })
      expect(repo.applyThreadTitle(thread.id, 'Later title', 'first')).toBeNull()
      expect(repo.getThreadById(thread.id)?.title).toBe('General')
    } finally {
      db.close()
    }
  })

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
