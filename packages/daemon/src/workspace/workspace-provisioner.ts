import { existsSync, lstatSync, mkdirSync, readdirSync, symlinkSync, unlinkSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { ProjectRepo } from '@cowoo/shared'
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
    if (!existsSync(absPath)) {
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

export function provisionProjectWorkspace(
  paths: CowooPaths,
  projectId: string,
  repos: readonly ProjectRepo[]
): string {
  const workspaceRoot = projectWorkspaceDir(paths, projectId)
  mkdirSync(workspaceRoot, { recursive: true })
  // Keep agents/ as a sibling directory outside workspace/ so repo search tools never scan memories.
  mkdirSync(projectAgentsDir(paths, projectId), { recursive: true })

  for (const entry of readdirSync(workspaceRoot)) {
    const linkPath = join(workspaceRoot, entry)
    if (lstatSync(linkPath).isSymbolicLink()) {
      unlinkSync(linkPath)
    }
  }

  for (const repo of repos) {
    const linkPath = join(workspaceRoot, repo.name)
    symlinkSync(repo.path, linkPath, 'dir')
  }

  return workspaceRoot
}

export function ensureThreadNotesDir(paths: CowooPaths, threadId: string): string {
  const dir = threadNotesDir(paths, threadId)
  mkdirSync(dir, { recursive: true })
  return dir
}
