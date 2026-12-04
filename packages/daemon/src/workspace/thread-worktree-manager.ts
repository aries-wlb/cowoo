import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { diagnosticErrorCode, type Project, type Thread, type WorktreeRef } from '@cowoo/shared'
import type { DaemonLogWriter } from '../server/daemon-log.js'
import { threadWorkspaceDir, type CowooPaths } from '../paths/cowoo-paths.js'

export function buildWorktreeBranchName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/^cowoo\//, '')
    .replace(/[^a-z0-9/_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[/-]+|[/-]+$/g, '')
  const branch = `cowoo/${slug}`
  try {
    execFileSync('git', ['check-ref-format', '--branch', branch], { stdio: 'pipe' })
  } catch {
    throw new Error('Provide a valid Git branch name that describes the work.')
  }
  return branch
}

function branchExists(repoPath: string, branch: string): boolean {
  try {
    execFileSync(
      'git',
      ['-C', repoPath, 'show-ref', '--verify', '--quiet', `refs/heads/${branch}`],
      {
        stdio: 'ignore'
      }
    )
    return true
  } catch {
    return false
  }
}

export function provisionThreadWorktrees(
  paths: CowooPaths,
  project: Project,
  thread: Thread,
  input: { readonly repos: readonly string[]; readonly branchName: string }
): WorktreeRef[] {
  const branch = buildWorktreeBranchName(input.branchName)
  const workspaceRoot = threadWorkspaceDir(paths, thread.id)
  mkdirSync(workspaceRoot, { recursive: true })
  const existingByRepo = new Map(thread.worktrees.map((wt) => [wt.repoName, wt]))
  const reposByName = new Map(project.repos.map((r) => [r.name, r]))

  for (const repoName of input.repos) {
    const repo = reposByName.get(repoName)
    if (!repo) {
      throw new Error(`Repository "${repoName}" is not linked to project "${project.name}".`)
    }
    if (!repo.isGit) {
      throw new Error(
        `Folder "${repoName}" is not a Git repository and cannot be mounted in Worktree mode.`
      )
    }

    const existing = existingByRepo.get(repo.name)
    if (existing && existsSync(existing.path)) {
      continue
    }

    const targetDir = resolve(join(workspaceRoot, repo.name))
    const rel = relative(workspaceRoot, targetDir)
    if (!rel || rel.startsWith('..') || rel.includes('/') || rel.includes('\\')) {
      throw new Error(`Unsafe worktree path for repository "${repo.name}".`)
    }

    if (branchExists(repo.path, branch)) {
      execFileSync('git', ['-C', repo.path, 'worktree', 'add', targetDir, branch], {
        stdio: 'pipe'
      })
    } else {
      execFileSync('git', ['-C', repo.path, 'worktree', 'add', '-b', branch, targetDir, 'HEAD'], {
        stdio: 'pipe'
      })
    }

    existingByRepo.set(repo.name, {
      repoName: repo.name,
      path: targetDir,
      branch
    })
  }

  return Array.from(existingByRepo.values())
}

export function removeThreadWorktrees(
  paths: CowooPaths,
  project: Project,
  thread: Thread,
  log?: DaemonLogWriter
): void {
  const reposByName = new Map(project.repos.map((r) => [r.name, r]))
  for (const wt of thread.worktrees) {
    const repo = reposByName.get(wt.repoName)
    if (repo?.isGit && existsSync(repo.path)) {
      try {
        execFileSync('git', ['-C', repo.path, 'worktree', 'remove', '--force', wt.path], {
          stdio: 'ignore'
        })
      } catch (error) {
        log?.({
          event: 'worktree_cleanup_issue',
          threadId: thread.id,
          stage: 'git_remove',
          code: diagnosticErrorCode(error)
        })
        rmSync(wt.path, { recursive: true, force: true })
      }
    } else {
      rmSync(wt.path, { recursive: true, force: true })
    }
  }
  const workspaceRoot = threadWorkspaceDir(paths, thread.id)
  if (existsSync(workspaceRoot)) {
    rmSync(workspaceRoot, { recursive: true, force: true })
  }
}
