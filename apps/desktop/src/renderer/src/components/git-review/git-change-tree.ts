import type { GitFileStatus, GitStatusFile, RepoGitStatus } from '@cowoo/shared'

export interface GitChangeFolderNode {
  readonly kind: 'folder'
  readonly id: string
  readonly path: string
  readonly segments: readonly string[]
  readonly status: GitFileStatus
  readonly children: readonly GitChangeTreeNode[]
}

export interface GitChangeFileNode {
  readonly kind: 'file'
  readonly id: string
  readonly name: string
  readonly file: GitStatusFile
}

export type GitChangeTreeNode = GitChangeFolderNode | GitChangeFileNode

export interface FlattenedGitChange {
  readonly repoId: string
  readonly repoName: string
  readonly workspacePrefix: string
  readonly file: GitStatusFile
}

interface MutableFolder {
  name: string
  path: string
  folders: Map<string, MutableFolder>
  files: GitStatusFile[]
}

const STATUS_PRIORITY: Record<GitFileStatus, number> = {
  deleted: 5,
  modified: 4,
  renamed: 3,
  added: 2,
  untracked: 1
}

function mergeStatus(a: GitFileStatus | null, b: GitFileStatus): GitFileStatus {
  if (!a) return b
  return STATUS_PRIORITY[b] > STATUS_PRIORITY[a] ? b : a
}

function compressFolder(
  folder: MutableFolder,
  parentSegments: string[]
): { node: GitChangeFolderNode; status: GitFileStatus } {
  let current = folder
  const segments = [...parentSegments, current.name]

  // Collapse single-child folder chains just like VS Code compact folders.
  while (current.files.length === 0 && current.folders.size === 1) {
    const onlyChild = current.folders.values().next().value
    if (!onlyChild) break
    current = onlyChild
    segments.push(current.name)
  }

  let aggregate: GitFileStatus | null = null
  const childFolders = Array.from(current.folders.values())
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map((sub) => {
      const built = compressFolder(sub, [])
      aggregate = mergeStatus(aggregate, built.status)
      return built.node
    })

  const childFiles: GitChangeFileNode[] = current.files
    .toSorted((a, b) => a.path.localeCompare(b.path))
    .map((file) => {
      aggregate = mergeStatus(aggregate, file.status)
      const name = file.path.split('/').pop() ?? file.path
      return { kind: 'file', id: `${file.section}:${file.path}`, name, file }
    })

  const status = aggregate ?? 'modified'
  return {
    status,
    node: {
      kind: 'folder',
      id: `dir:${current.path}`,
      path: current.path,
      segments,
      status,
      children: [...childFolders, ...childFiles]
    }
  }
}

export function buildCompactChangeTree(files: readonly GitStatusFile[]): GitChangeTreeNode[] {
  const root: MutableFolder = { name: '', path: '', folders: new Map(), files: [] }

  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean)
    if (parts.length <= 1) {
      root.files.push(file)
      continue
    }
    let cursor = root
    for (let i = 0; i < parts.length - 1; i++) {
      const segment = parts[i]!
      const nextPath = cursor.path ? `${cursor.path}/${segment}` : segment
      let child = cursor.folders.get(segment)
      if (!child) {
        child = { name: segment, path: nextPath, folders: new Map(), files: [] }
        cursor.folders.set(segment, child)
      }
      cursor = child
    }
    cursor.files.push(file)
  }

  const folders = Array.from(root.folders.values())
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map((folder) => compressFolder(folder, []).node)

  const rootFiles: GitChangeFileNode[] = root.files
    .toSorted((a, b) => a.path.localeCompare(b.path))
    .map((file) => ({
      kind: 'file',
      id: `${file.section}:${file.path}`,
      name: file.path.split('/').pop() ?? file.path,
      file
    }))

  return [...folders, ...rootFiles]
}

export function collectFolderFiles(node: GitChangeFolderNode): GitStatusFile[] {
  const result: GitStatusFile[] = []
  const visit = (children: readonly GitChangeTreeNode[]): void => {
    for (const child of children) {
      if (child.kind === 'file') result.push(child.file)
      else visit(child.children)
    }
  }
  visit(node.children)
  return result
}

export function flattenChangedEntries(repos: readonly RepoGitStatus[]): FlattenedGitChange[] {
  const items: FlattenedGitChange[] = []
  for (const repo of repos) {
    for (const file of repo.staged) {
      items.push({
        repoId: repo.repoId,
        repoName: repo.repoName,
        workspacePrefix: repo.workspacePrefix,
        file
      })
    }
    for (const file of repo.unstaged) {
      items.push({
        repoId: repo.repoId,
        repoName: repo.repoName,
        workspacePrefix: repo.workspacePrefix,
        file
      })
    }
  }
  return items
}

export function gitStatusLetter(status: GitFileStatus): string {
  switch (status) {
    case 'added':
      return 'A'
    case 'deleted':
      return 'D'
    case 'renamed':
      return 'R'
    case 'untracked':
      return 'U'
    default:
      return 'M'
  }
}

export function gitStatusTextClass(status: GitFileStatus): string {
  switch (status) {
    case 'added':
    case 'untracked':
      return 'text-emerald-600 dark:text-emerald-400'
    case 'deleted':
      return 'text-destructive'
    case 'renamed':
      return 'text-brand-text'
    default:
      return 'text-amber-600 dark:text-amber-400'
  }
}

export function gitStatusDotClass(status: GitFileStatus): string {
  switch (status) {
    case 'added':
    case 'untracked':
      return 'bg-emerald-500/70'
    case 'deleted':
      return 'bg-destructive/75'
    case 'renamed':
      return 'bg-brand-text/75'
    default:
      return 'bg-amber-500/75'
  }
}

export function fileTypeBadge(filePath: string): { label: string; className: string } {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.test.ts') || lower.endsWith('.test.tsx') || lower.endsWith('.spec.ts')) {
    return { label: 'TS', className: 'text-amber-600 dark:text-amber-400' }
  }
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) {
    return { label: 'TS', className: 'text-brand-text' }
  }
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs')) {
    return { label: 'JS', className: 'text-amber-600 dark:text-amber-400' }
  }
  if (lower.endsWith('.json')) {
    return { label: '{}', className: 'text-emerald-600 dark:text-emerald-400' }
  }
  if (lower.endsWith('.css') || lower.endsWith('.scss')) {
    return { label: '#', className: 'text-brand-text' }
  }
  if (lower.endsWith('.md') || lower.endsWith('.mdx')) {
    return { label: 'M', className: 'text-muted-foreground' }
  }
  return { label: '≡', className: 'text-muted-foreground' }
}
