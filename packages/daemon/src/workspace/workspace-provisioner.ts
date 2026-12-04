import {
  existsSync,
  lstatSync,
  mkdirSync,
  readlinkSync,
  readdirSync,
  statSync,
  symlinkSync,
  unlinkSync
} from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { ProjectRepo, WorkspaceMode } from '@cowoo/shared'
import {
  projectAgentsDir,
  projectWorkspaceDir,
  threadNotesDir,
  type CowooPaths
} from '../paths/cowoo-paths.js'

export function inspectRepoPaths(repoPaths: readonly string[]): ProjectRepo[] {
  const usedNames = new Set<string>()
  return repoPaths.map((rawPath) => {
    const absPath = resolve(rawPath)
    if (!existsSync(absPath) || !statSync(absPath).isDirectory()) {
      throw new Error(`Repository folder does not exist: ${absPath}`)
    }
    const baseName = basename(absPath)
    let uniqueName = baseName
    let suffix = 2
    while (usedNames.has(uniqueName)) {
      uniqueName = `${baseName}-${suffix}`
      suffix += 1
    }
    usedNames.add(uniqueName)
    return {
      name: uniqueName,
      path: absPath,
      isGit: existsSync(join(absPath, '.git'))
    }
  })
}

export function assertWorkspaceModeRepos(mode: WorkspaceMode, repos: readonly ProjectRepo[]): void {
  if (mode === 'local' && repos.length > 1) {
    throw new Error('Local mode supports at most one linked folder.')
  }
  if (mode === 'worktree' && repos.some((repo) => !repo.isGit)) {
    throw new Error('Worktree mode requires every linked folder to be a Git repository.')
  }
}

export function hasProjectContent(repos: readonly ProjectRepo[]): boolean {
  return repos.some((repo) => {
    try {
      return readdirSync(repo.path).some((name) => name !== '.git' && name !== '.DS_Store')
    } catch {
      // Let the Manager report an unreadable linked directory during its review.
      return true
    }
  })
}

export function ensureProjectWorkspace(
  paths: CowooPaths,
  projectId: string,
  repos: readonly ProjectRepo[]
): string {
  const workspaceRoot = projectWorkspaceDir(paths, projectId)
  mkdirSync(workspaceRoot, { recursive: true })

  for (const repo of repos) {
    const linkPath = join(workspaceRoot, repo.name)
    const info = lstatSync(linkPath, { throwIfNoEntry: false })
    if (info) {
      if (!info.isSymbolicLink())
        throw new Error(`Workspace mount path already exists: ${linkPath}`)
      if (resolve(workspaceRoot, readlinkSync(linkPath)) === repo.path) continue
      unlinkSync(linkPath)
    }
    symlinkSync(repo.path, linkPath, 'dir')
  }
  return workspaceRoot
}

export function provisionProjectWorkspace(
  paths: CowooPaths,
  projectId: string,
  repos: readonly ProjectRepo[]
): string {
  const workspaceRoot = ensureProjectWorkspace(paths, projectId, repos)
  // Keep agents/ as a sibling directory outside workspace/ so repo search tools never scan memories.
  mkdirSync(projectAgentsDir(paths, projectId), { recursive: true })

  const mountNames = new Set(repos.map((repo) => repo.name))
  for (const entry of readdirSync(workspaceRoot)) {
    if (mountNames.has(entry)) continue
    const linkPath = join(workspaceRoot, entry)
    if (lstatSync(linkPath).isSymbolicLink()) unlinkSync(linkPath)
  }
  return workspaceRoot
}

export function ensureThreadNotesDir(paths: CowooPaths, threadId: string): string {
  const dir = threadNotesDir(paths, threadId)
  mkdirSync(dir, { recursive: true })
  return dir
}
