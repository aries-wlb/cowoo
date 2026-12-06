import type { Project, ProjectRepo, Thread } from '@cowoo/shared'
import { existsSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

export const DEFAULT_LOCAL_GIT_SCAN_DEPTH = 4
const MAX_DISCOVERED_REPOS = 64

const IGNORED_DIR_NAMES = new Set([
  'node_modules',
  'dist',
  'build',
  'out',
  'target',
  'vendor',
  'coverage',
  '__pycache__',
  'venv'
])

export interface DiscoveredGitRepo {
  readonly repoId: string
  readonly repoName: string
  readonly repoPath: string
  readonly workspacePrefix: string
  readonly fallbackBranch: string | null
}

function toPosixPath(input: string): string {
  return sep === '\\' ? input.split(sep).join('/') : input
}

function safeRealpath(dirPath: string): string {
  try {
    return realpathSync(dirPath)
  } catch {
    return resolve(dirPath)
  }
}

function isDirectorySafe(dirPath: string): boolean {
  try {
    return statSync(dirPath).isDirectory()
  } catch {
    return false
  }
}

function hasGitMarker(dirPath: string): boolean {
  return existsSync(join(dirPath, '.git'))
}

function shouldSkipChildDir(name: string): boolean {
  return name.startsWith('.') || IGNORED_DIR_NAMES.has(name)
}

export function discoverLocalGitRepos(
  projectRepos: readonly ProjectRepo[],
  options?: { readonly maxDepth?: number }
): DiscoveredGitRepo[] {
  const maxDepth = Math.max(0, options?.maxDepth ?? DEFAULT_LOCAL_GIT_SCAN_DEPTH)
  const visitedDirs = new Set<string>()
  const seenRepos = new Set<string>()
  const singleContainerRoot =
    projectRepos.length === 1 &&
    projectRepos[0] !== undefined &&
    !hasGitMarker(resolve(projectRepos[0].path))

  const discovered: DiscoveredGitRepo[] = []

  const walk = (root: ProjectRepo, rootAbs: string, currentAbs: string, depth: number): void => {
    if (discovered.length >= MAX_DISCOVERED_REPOS) {
      return
    }
    const canonical = safeRealpath(currentAbs)
    if (visitedDirs.has(canonical)) {
      return
    }
    visitedDirs.add(canonical)

    // Prune immediately once a Git repository root (.git dir or worktree/submodule file) is found.
    if (hasGitMarker(currentAbs)) {
      if (seenRepos.has(canonical)) {
        return
      }
      seenRepos.add(canonical)
      const rel = relative(rootAbs, currentAbs)
      const relPosix = rel ? toPosixPath(rel) : ''
      const workspacePrefix = relPosix ? `${root.name}/${relPosix}` : root.name
      const repoName = singleContainerRoot && relPosix ? relPosix : workspacePrefix
      discovered.push({
        repoId: workspacePrefix,
        repoName,
        repoPath: currentAbs,
        workspacePrefix,
        fallbackBranch: null
      })
      return
    }

    if (depth >= maxDepth) {
      return
    }

    let entries
    try {
      entries = readdirSync(currentAbs, { withFileTypes: true })
    } catch {
      return
    }

    entries.sort((a, b) => a.name.localeCompare(b.name))

    for (const entry of entries) {
      if (discovered.length >= MAX_DISCOVERED_REPOS) {
        break
      }
      if (shouldSkipChildDir(entry.name)) {
        continue
      }
      if (!entry.isDirectory() && !entry.isSymbolicLink()) {
        continue
      }
      const childAbs = join(currentAbs, entry.name)
      if (entry.isSymbolicLink() && !isDirectorySafe(childAbs)) {
        continue
      }
      walk(root, rootAbs, childAbs, depth + 1)
    }
  }

  for (const root of projectRepos) {
    const rootAbs = resolve(root.path)
    if (!existsSync(rootAbs) || !isDirectorySafe(rootAbs)) {
      continue
    }
    walk(root, rootAbs, rootAbs, 0)
  }

  return discovered
}

export function resolveThreadGitTargets(
  project: Project,
  thread: Thread,
  options?: { readonly maxDepth?: number }
): DiscoveredGitRepo[] {
  // Worktree mode must strictly expose only mounted worktrees, never scan writable local repos.
  if (thread.workspaceMode === 'worktree') {
    return thread.worktrees.map((wt) => ({
      repoId: wt.repoName,
      repoName: wt.repoName,
      repoPath: wt.path,
      workspacePrefix: wt.repoName,
      fallbackBranch: wt.branch
    }))
  }
  return discoverLocalGitRepos(project.repos, options)
}
