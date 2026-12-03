import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { CreateAgentInputSchema } from '@cowoo/shared'
import { CowooDatabase } from '../db/cowoo-database.js'
import { ProjectRepository } from '../db/project-repository.js'
import { hasUserMessagesInThread } from '../db/thread-title.js'
import { AgentMemoryStore } from '../memory/agent-memory-store.js'
import { resolveCowooPaths } from '../paths/cowoo-paths.js'
import {
  createStreamingAgentMessage,
  createUserMessage,
  insertMessageRow
} from './thread-message-store.js'
import { buildThreadTurnInput } from './thread-turn-input.js'
import type { ThreadTurnRunnerDeps } from './thread-turn-runner.js'

const tempDirs: string[] = []

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

function setupHarness() {
  const root = mkdtempSync(join(tmpdir(), 'cowoo-turn-input-'))
  tempDirs.push(root)
  const paths = resolveCowooPaths(join(root, '.cowoo'))
  const db = new CowooDatabase(':memory:')
  const repository = new ProjectRepository(db.db, paths)
  const memoryStore = new AgentMemoryStore(paths)
  const project = repository.createProject({
    name: 'Demo',
    repoPaths: [],
    defaultWorkspaceMode: 'local'
  })
  const agentA = repository.createAgent(
    CreateAgentInputSchema.parse({
      scope: 'project',
      projectId: project.id,
      name: 'FE',
      engine: 'claude'
    })
  )
  const agentB = repository.createAgent(
    CreateAgentInputSchema.parse({
      scope: 'project',
      projectId: project.id,
      name: 'BE',
      engine: 'codex'
    })
  )
  const deps: ThreadTurnRunnerDeps = {
    db: db.db,
    paths,
    repository,
    memoryStore,
    getDaemonUrl: () => 'http://127.0.0.1:4319',
    daemonToken: 'test-token',
    broadcast: () => {}
  }
  return { db, repository, project, agentA, agentB, deps }
}

describe('buildThreadTurnInput thread title prompt', () => {
  it('appends set_thread_title instruction only for the first triggered agent on the opening message', () => {
    const { db, repository, project, agentA, agentB, deps } = setupHarness()
    try {
      const thread = repository.createThread({
        projectId: project.id,
        workspaceMode: 'local'
      })
      expect(hasUserMessagesInThread(db.db, thread.id)).toBe(false)

      const userMsg = createUserMessage(thread.id, agentA.id, '@FE @BE inspect login flow', 100)
      insertMessageRow(db.db, userMsg)
      expect(hasUserMessagesInThread(db.db, thread.id)).toBe(true)

      const msgA = createStreamingAgentMessage(thread.id, agentA.id, 101)
      const msgB = createStreamingAgentMessage(thread.id, agentB.id, 102)
      const teammates = [agentA, agentB]
      const signal = new AbortController().signal

      const turnA = buildThreadTurnInput(
        deps,
        {
          project,
          thread,
          teammates,
          agent: agentA,
          prompt: userMsg.content,
          appendThreadTitlePrompt: true,
          otherMentionedAgents: ['BE'],
          agentMessage: msgA
        },
        signal
      )
      expect(turnA.prompt).toContain(userMsg.content)
      expect(turnA.prompt).toContain('set_thread_title')
      expect(turnA.prompt).toContain('also addresses "BE"')

      const turnB = buildThreadTurnInput(
        deps,
        {
          project,
          thread,
          teammates,
          agent: agentB,
          prompt: userMsg.content,
          appendThreadTitlePrompt: false,
          otherMentionedAgents: ['FE'],
          agentMessage: msgB
        },
        signal
      )
      expect(turnB.prompt).toContain(userMsg.content)
      expect(turnB.prompt).toContain('also addresses "FE"')
      expect(turnB.prompt).not.toContain('set_thread_title')

      const followUp = buildThreadTurnInput(
        deps,
        {
          project,
          thread,
          teammates,
          agent: agentA,
          prompt: '@FE check tests too',
          appendThreadTitlePrompt: false,
          agentMessage: createStreamingAgentMessage(thread.id, agentA.id, 200)
        },
        signal
      )
      expect(followUp.prompt).toBe('@FE check tests too')
    } finally {
      db.close()
    }
  })

  it('does not append set_thread_title instruction for direct chat threads', () => {
    const { db, repository, project, agentA, deps } = setupHarness()
    try {
      const directThread = repository.getOrCreateDirectThread(project.id, agentA.id)!
      const userMsg = createUserMessage(directThread.id, agentA.id, 'hello', 100)
      insertMessageRow(db.db, userMsg)

      const turn = buildThreadTurnInput(
        deps,
        {
          project,
          thread: directThread,
          teammates: [agentA],
          agent: agentA,
          prompt: userMsg.content,
          appendThreadTitlePrompt: true,
          agentMessage: createStreamingAgentMessage(directThread.id, agentA.id, 101)
        },
        new AbortController().signal
      )
      expect(turn.prompt).toBe(userMsg.content)
      expect(turn.prompt).not.toContain('set_thread_title')
    } finally {
      db.close()
    }
  })
})

it('selects cwd and describes the current mounts as a project and its worktrees change', () => {
  const { db, repository, project, agentA, deps } = setupHarness()
  try {
    const thread = repository.createThread({ projectId: project.id })
    const build = (currentThread = thread) =>
      buildThreadTurnInput(
        deps,
        {
          thread: currentThread,
          project: repository.getProjectById(project.id)!,
          agent: agentA,
          teammates: [agentA],
          prompt: 'inspect',
          agentMessage: createStreamingAgentMessage(thread.id, agentA.id, 1)
        },
        new AbortController().signal
      )
    const empty = build()
    expect(empty.systemContext).toContain('No directories are mounted')
    const first = mkdtempSync(join(deps.paths.rootDir, 'first-'))
    const second = mkdtempSync(join(deps.paths.rootDir, 'second-'))
    repository.updateProject(project.id, { repoPaths: [first] })
    expect(build().cwd).toBe(first)
    repository.updateProject(project.id, { repoPaths: [first, second] })
    const multi = build()
    expect(multi.workspaceMountPaths).toEqual([first, second])
    expect(multi.cwd).toBe(empty.cwd)
    for (const mount of repository.getProjectById(project.id)!.repos)
      expect(multi.systemContext).toContain(`./${mount.name}/ -> ${mount.path}`)
    const isolated = build({ ...thread, workspaceMode: 'worktree', worktrees: [] })
    expect(isolated.systemContext).not.toContain(first)
    expect(isolated.workspaceMountPaths).toEqual([])
    expect(isolated.cwd).not.toBe(multi.cwd)
    expect(existsSync(isolated.cwd)).toBe(true)
    const path = join(isolated.cwd, 'api')
    expect(
      build({
        ...thread,
        workspaceMode: 'worktree',
        worktrees: [{ repoName: 'api', branch: 'feature', path }]
      })
    ).toMatchObject({ cwd: path, workspaceMountPaths: [path] })
    repository.updateProject(project.id, { repoPaths: [second] })
    expect(build().cwd).toBe(second)
  } finally {
    db.close()
  }
})
