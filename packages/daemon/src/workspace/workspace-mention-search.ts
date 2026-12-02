import { readdir, realpath, stat } from 'node:fs/promises'
import { join, posix } from 'node:path'
import { displayWorkspacePath, type WorkspaceMention } from '@cowoo/shared'
import { listSkillCatalog } from './skill-catalog.js'
import type { fileWorkspace } from './workspace-file-browser.js'

type Workspace = ReturnType<typeof fileWorkspace>
const skipTraversal = new Set(['node_modules', '.pnpm', '.next', '.venv', '__pycache__'])
const MAX_SEARCH_DEPTH = 12
const MAX_VISITED_DIRS = 500

export async function searchMentionPaths(
  workspace: Workspace,
  query: string,
  signal?: AbortSignal
): Promise<WorkspaceMention[]> {
  const folders: WorkspaceMention[] = [],
    files: WorkspaceMention[] = []
  const dirs = workspace.mounts.map((m) => ({ path: m.name, directory: m.path, depth: 0 }))
  const visited = new Set<string>()
  const limit = query ? 20 : Infinity
  for (let i = 0; i < dirs.length; i++) {
    signal?.throwIfAborted()
    const dir = dirs[i]!
    const real = await realpath(dir.directory).catch(() => null)
    if (!real || visited.has(real)) continue
    visited.add(real)
    const entries = await readdir(dir.directory, { withFileTypes: true }).catch(() => [])
    for (const entry of entries.toSorted((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === '.git') continue
      const path = posix.join(dir.path, entry.name)
      const absolute = join(dir.directory, entry.name)
      if (
        query &&
        entry.isDirectory() &&
        !skipTraversal.has(entry.name) &&
        dir.depth < MAX_SEARCH_DEPTH &&
        visited.size + dirs.length - i <= MAX_VISITED_DIRS
      )
        dirs.push({ path, directory: absolute, depth: dir.depth + 1 })
      const candidate = query.startsWith('./')
        ? displayWorkspacePath(
            path,
            workspace.mounts.length === 1 ? workspace.mounts[0]?.name : undefined
          )
        : query.includes('/')
          ? path
          : entry.name
      if (!candidate.toLowerCase().includes(query)) continue
      const info = entry.isSymbolicLink() ? await stat(absolute).catch(() => null) : entry
      if (info?.isDirectory() && folders.length < limit) folders.push({ kind: 'folder', path })
      if (info?.isFile() && files.length < limit) files.push({ kind: 'file', path })
      if (folders.length === limit && files.length === limit) return [...folders, ...files]
    }
  }
  return [...folders, ...files]
}

export async function searchWorkspaceMentions(
  workspace: Workspace,
  input: string,
  signal?: AbortSignal
): Promise<WorkspaceMention[]> {
  const query = input.trim().toLowerCase()
  const [catalog, paths] = await Promise.all([
    listSkillCatalog(workspace.mounts.map((m) => m.path)),
    searchMentionPaths(workspace, query, signal)
  ])
  const skills = catalog
    .filter(
      (skill) =>
        skill.name.toLowerCase().includes(query) || skill.description.toLowerCase().includes(query)
    )
    .map(({ name, description, path }) => ({ kind: 'skill' as const, name, description, path }))
  return [...skills, ...paths]
}
