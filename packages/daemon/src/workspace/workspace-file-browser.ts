import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import {
  access,
  chmod,
  lstat,
  open,
  readdir,
  realpath,
  rename,
  rm,
  stat,
  writeFile
} from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path'
import type {
  FileBrowserPreview,
  Project,
  SaveFileInput,
  Thread,
  WorkspaceFileEntry
} from '@cowoo/shared'
import { projectWorkspaceDir, threadWorkspaceDir, type CowooPaths } from '../paths/cowoo-paths.js'

const maxPreviewBytes = 2 * 1024 * 1024

export function fileWorkspace(paths: CowooPaths, project: Project, thread: Thread | null) {
  if (thread?.workspaceMode === 'worktree' && thread.worktrees.length) {
    return {
      root: threadWorkspaceDir(paths, thread.id),
      mounts: thread.worktrees.map((wt) => ({ name: wt.repoName, path: wt.path }))
    }
  }
  return { root: projectWorkspaceDir(paths, project.id), mounts: project.repos }
}

type FileWorkspace = ReturnType<typeof fileWorkspace>

async function workspacePath(workspace: FileWorkspace, canonical: string): Promise<string | null> {
  for (const mount of workspace.mounts) {
    const root = await realpath(mount.path).catch(() => null)
    if (!root) continue
    const rest = relative(root, canonical)
    if (rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest)) {
      return [mount.name, ...rest.split(sep).filter(Boolean)].join('/')
    }
  }
  return null
}

export async function listWorkspaceDirectory(
  workspace: FileWorkspace,
  path: string
): Promise<WorkspaceFileEntry[]> {
  if (!path) return workspace.mounts.map(({ name }) => ({ name, path: name, directory: true }))
  const [name, ...parts] = path.split('/')
  const mount = workspace.mounts.find((item) => item.name === name)
  if (!mount || parts.some((part) => !part || part === '..' || part === '.'))
    throw new Error('Invalid workspace directory')
  const dir = await realpath(join(mount.path, ...parts))
  if ((await workspacePath(workspace, dir)) === null) throw new Error('Directory outside workspace')
  const entries = await readdir(dir, { withFileTypes: true })
  const result: WorkspaceFileEntry[] = []
  for (const entry of entries) {
    let directory = entry.isDirectory()
    if (entry.isSymbolicLink()) {
      const target = await realpath(join(dir, entry.name)).catch(() => null)
      if (!target) continue
      const info = await stat(target).catch(() => null)
      directory = Boolean(info?.isDirectory())
      if (
        directory &&
        (target === dir ||
          dir.startsWith(target + sep) ||
          (await workspacePath(workspace, target)) === null)
      )
        continue
      if (!directory && !info?.isFile()) continue
    } else if (!directory && !entry.isFile()) continue
    result.push({ name: entry.name, path: `${path}/${entry.name}`, directory })
  }
  return result.toSorted(
    (a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name)
  )
}

async function resolveFilePath(workspace: FileWorkspace, path: string) {
  const absolute = path.startsWith(`~${sep}`) ? join(homedir(), path.slice(2)) : path
  let target = resolve(workspace.root, absolute)
  if (
    !isAbsolute(absolute) &&
    workspace.mounts.length === 1 &&
    !workspace.mounts.some((m) => normalize(absolute).split(sep)[0] === m.name)
  ) {
    target = resolve(workspace.mounts[0]!.path, absolute)
  }
  return realpath(target)
}

async function readFileBytes(canonical: string, limit: number) {
  // Nonblocking open allows a link to a FIFO to fail the regular-file check without hanging.
  const file = await open(canonical, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    const info = await file.stat()
    if (!info.isFile()) throw new Error('Not a regular file')
    if (info.size > limit) throw new Error('File exceeds preview limit')
    const buffer = Buffer.alloc(info.size)
    let offset = 0
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset, offset)
      if (!bytesRead) break
      offset += bytesRead
    }
    return { bytes: buffer.subarray(0, offset), mode: info.mode }
  } finally {
    await file.close()
  }
}

async function readTextFile(canonical: string) {
  const { bytes, mode } = await readFileBytes(canonical, maxPreviewBytes)
  if (bytes.includes(0)) throw new Error('Binary file')
  const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  return {
    content,
    revision: createHash('sha256').update(bytes).digest('hex'),
    mode,
    bom: bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))
  }
}

const imageTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon'
}

export async function readPreviewImage(workspace: FileWorkspace, path: string) {
  const canonical = await resolveFilePath(workspace, path)
  const mime = imageTypes[extname(canonical).toLowerCase()]
  if (!mime) throw new Error('Unsupported image')
  const { bytes } = await readFileBytes(canonical, 16 * 1024 * 1024)
  return { bytes, mime }
}

export async function previewFile(
  workspace: FileWorkspace,
  path: string
): Promise<FileBrowserPreview> {
  const canonical = await resolveFilePath(workspace, path)
  const location = { path: canonical, workspacePath: await workspacePath(workspace, canonical) }
  if (imageTypes[extname(canonical).toLowerCase()]) return { ...location, kind: 'image' }
  try {
    const { content, revision } = await readTextFile(canonical)
    return { ...location, content, revision }
  } catch {
    return { ...location, kind: 'unsupported' }
  }
}

export class FileEditConflict extends Error {}
const savingFiles = new Set<string>()

export async function saveFile(workspace: FileWorkspace, path: string, input: SaveFileInput) {
  const target = await resolveFilePath(workspace, path)
  if ((await workspacePath(workspace, target)) === null) throw new Error('File outside workspace')
  if (savingFiles.has(target)) throw new FileEditConflict('Another save is in progress')
  savingFiles.add(target)
  const temporary = join(dirname(target), `.cowoo-${randomUUID()}.tmp`)
  try {
    await access(target, constants.W_OK)
    const original = await readTextFile(target)
    if (original.revision !== input.revision) throw new FileEditConflict('File changed on disk')
    const bytes = Buffer.from((original.bom ? '\ufeff' : '') + input.content)
    if (bytes.length > maxPreviewBytes || bytes.includes(0))
      throw new Error('Unsupported file content')
    await writeFile(temporary, bytes, { flag: 'wx', mode: 0o600 })
    await chmod(temporary, original.mode & 0o777)
    if (
      !(await lstat(target)).isFile() ||
      (await readTextFile(target)).revision !== original.revision
    ) {
      throw new FileEditConflict('File changed on disk')
    }
    await rename(temporary, target)
    return { revision: createHash('sha256').update(bytes).digest('hex') }
  } finally {
    savingFiles.delete(target)
    await rm(temporary, { force: true })
  }
}
