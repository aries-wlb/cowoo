import type {
  GitChangeSection,
  GitFileStatus,
  GitStatusFile,
  Project,
  RepoGitStatus,
  Thread,
  ThreadGitFileDiffResponse,
  ThreadGitStatusResponse
} from '@cowoo/shared'
import {
  closeSync,
  existsSync,
  lstatSync,
  openSync,
  readlinkSync,
  readSync,
  realpathSync
} from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import {
  findTargetRepo,
  mapSingleStatusCode,
  normalizeAndValidateRepoPath,
  runGitSafe
} from './git-command-runner.js'
import { resolveThreadGitTargets, type DiscoveredGitRepo } from './git-repo-discovery.js'

export {
  commitThreadGitRepo,
  discardThreadGitFiles,
  stageThreadGitFiles,
  unstageThreadGitFiles
} from './git-review-actions.js'

const MAX_FILES_PER_SECTION = 400
const MAX_PATCH_BYTES = 128 * 1024

function resolveBranchAndSync(
  repoPath: string,
  fallbackBranch: string | null
): { branch: string | null; ahead: number; behind: number } {
  const branchRaw = runGitSafe(repoPath, ['rev-parse', '--abbrev-ref', 'HEAD'])?.trim()
  const branch = branchRaw && branchRaw.length > 0 ? branchRaw : fallbackBranch
  const countRaw = runGitSafe(repoPath, [
    'rev-list',
    '--left-right',
    '--count',
    '@{upstream}...HEAD'
  ])?.trim()
  if (!countRaw) {
    return { branch, ahead: 0, behind: 0 }
  }
  const [behindText, aheadText] = countRaw.split(/\s+/)
  const behind = Number.parseInt(behindText ?? '0', 10)
  const ahead = Number.parseInt(aheadText ?? '0', 10)
  return {
    branch,
    ahead: Number.isFinite(ahead) && ahead > 0 ? ahead : 0,
    behind: Number.isFinite(behind) && behind > 0 ? behind : 0
  }
}

function parseNumstatZ(raw: string | null): Map<string, { additions: number; deletions: number }> {
  const map = new Map<string, { additions: number; deletions: number }>()
  if (!raw) return map
  const tokens = raw.split('\0')
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token) continue
    const parts = token.split('\t')
    if (parts.length < 3) continue
    const adds = Number.parseInt(parts[0] ?? '0', 10)
    const dels = Number.parseInt(parts[1] ?? '0', 10)
    let filePath = parts.slice(2).join('\t')
    // For renames in `git diff --numstat -z`, the path field is empty and followed by old\0new\0.
    if (!filePath) {
      const nextPath = tokens[i + 2]
      i += 2
      if (!nextPath) continue
      filePath = nextPath
    }
    map.set(filePath, {
      additions: Number.isFinite(adds) && adds > 0 ? adds : 0,
      deletions: Number.isFinite(dels) && dels > 0 ? dels : 0
    })
  }
  return map
}

function parsePorcelainStatus(
  raw: string,
  stagedStats: Map<string, { additions: number; deletions: number }>,
  unstagedStats: Map<string, { additions: number; deletions: number }>
): { staged: GitStatusFile[]; unstaged: GitStatusFile[] } {
  const tokens = raw.split('\0')
  const staged: GitStatusFile[] = []
  const unstaged: GitStatusFile[] = []

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token || token.length < 4) continue
    const x = token[0] ?? ' '
    const y = token[1] ?? ' '
    const filePath = token.slice(3)
    if (!filePath) continue

    let originalPath: string | undefined
    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') {
      originalPath = tokens[i + 1] || undefined
      i += 1
    }

    if (x === '?' && y === '?') {
      if (unstaged.length < MAX_FILES_PER_SECTION) {
        unstaged.push({
          path: filePath,
          status: 'untracked',
          section: 'unstaged',
          additions: 0,
          deletions: 0
        })
      }
      continue
    }

    if (x !== ' ' && x !== '?' && staged.length < MAX_FILES_PER_SECTION) {
      const counts = stagedStats.get(filePath)
      staged.push({
        path: filePath,
        ...(originalPath ? { originalPath } : {}),
        status: mapSingleStatusCode(x),
        section: 'staged',
        additions: counts?.additions ?? 0,
        deletions: counts?.deletions ?? 0
      })
    }

    if (y !== ' ' && y !== '?' && unstaged.length < MAX_FILES_PER_SECTION) {
      const counts = unstagedStats.get(filePath)
      unstaged.push({
        path: filePath,
        ...(originalPath ? { originalPath } : {}),
        status: mapSingleStatusCode(y),
        section: 'unstaged',
        additions: counts?.additions ?? 0,
        deletions: counts?.deletions ?? 0
      })
    }
  }

  return { staged, unstaged }
}

function collectRepoStatus(target: DiscoveredGitRepo): RepoGitStatus {
  if (!existsSync(target.repoPath)) {
    return {
      repoId: target.repoId,
      repoName: target.repoName,
      repoPath: target.repoPath,
      workspacePrefix: target.workspacePrefix,
      branch: target.fallbackBranch,
      ahead: 0,
      behind: 0,
      staged: [],
      unstaged: []
    }
  }

  const { branch, ahead, behind } = resolveBranchAndSync(target.repoPath, target.fallbackBranch)
  const porcelain = runGitSafe(target.repoPath, ['status', '--porcelain=v1', '-z', '-uall'])
  if (!porcelain) {
    return {
      repoId: target.repoId,
      repoName: target.repoName,
      repoPath: target.repoPath,
      workspacePrefix: target.workspacePrefix,
      branch,
      ahead,
      behind,
      staged: [],
      unstaged: []
    }
  }

  const stagedStats = parseNumstatZ(
    runGitSafe(target.repoPath, ['diff', '--cached', '--numstat', '-z'])
  )
  const unstagedStats = parseNumstatZ(runGitSafe(target.repoPath, ['diff', '--numstat', '-z']))
  const { staged, unstaged } = parsePorcelainStatus(porcelain, stagedStats, unstagedStats)

  return {
    repoId: target.repoId,
    repoName: target.repoName,
    repoPath: target.repoPath,
    workspacePrefix: target.workspacePrefix,
    branch,
    ahead,
    behind,
    staged,
    unstaged
  }
}

export function collectThreadGitStatus(project: Project, thread: Thread): ThreadGitStatusResponse {
  const repos = resolveThreadGitTargets(project, thread).map(collectRepoStatus)
  const totalStaged = repos.reduce((sum, repo) => sum + repo.staged.length, 0)
  const totalUnstaged = repos.reduce((sum, repo) => sum + repo.unstaged.length, 0)
  return {
    threadId: thread.id,
    workspaceMode: thread.workspaceMode,
    totalFiles: totalStaged + totalUnstaged,
    totalStaged,
    totalUnstaged,
    repos
  }
}

function countDiffLines(patch: string): { additions: number; deletions: number } {
  let additions = 0
  let deletions = 0
  for (const line of patch.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++')) additions += 1
    else if (line.startsWith('-') && !line.startsWith('---')) deletions += 1
  }
  return { additions, deletions }
}

function buildUntrackedPreview(
  repoPath: string,
  filePath: string
): { patch: string; additions: number; truncated: boolean; isBinary: boolean } {
  const fullPath = resolve(repoPath, filePath)
  try {
    const lstats = lstatSync(fullPath)
    // Never follow untracked symlinks into targets outside the repository; render symlink target like Git.
    if (lstats.isSymbolicLink()) {
      const target = readlinkSync(fullPath)
      const header = `--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,1 @@`
      return {
        patch: `${header}\n+${target}`,
        additions: 1,
        truncated: false,
        isBinary: false
      }
    }
    if (!lstats.isFile()) {
      return { patch: '', additions: 0, truncated: false, isBinary: true }
    }
    const repoReal = realpathSync(resolve(repoPath))
    const fileReal = realpathSync(fullPath)
    const rel = relative(repoReal, fileReal)
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) {
      throw new Error(`File path escapes repository boundary: ${filePath}`)
    }
    const bytesToRead = Math.min(lstats.size, MAX_PATCH_BYTES)
    const buf = Buffer.alloc(bytesToRead)
    const fd = openSync(fullPath, 'r')
    try {
      readSync(fd, buf, 0, bytesToRead, 0)
    } finally {
      closeSync(fd)
    }
    if (buf.includes(0)) {
      return { patch: '', additions: 0, truncated: false, isBinary: true }
    }
    const text = buf.toString('utf8')
    const lines = text.length === 0 ? [] : text.replace(/\n$/, '').split('\n')
    const header = `--- /dev/null\n+++ b/${filePath}\n@@ -0,0 +1,${lines.length} @@`
    const body = lines.map((line) => `+${line}`).join('\n')
    const truncated = lstats.size > MAX_PATCH_BYTES
    return {
      patch: body ? `${header}\n${body}` : header,
      additions: lines.length,
      truncated,
      isBinary: false
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('escapes repository boundary')) {
      throw error
    }
    return { patch: '', additions: 0, truncated: false, isBinary: false }
  }
}

function detectFileStatus(
  repoPath: string,
  filePath: string,
  section: GitChangeSection
): GitFileStatus {
  const raw =
    runGitSafe(repoPath, ['status', '--porcelain=v1', '-z', '-uall', '--', filePath]) ?? ''
  const first = raw.split('\0')[0]
  if (!first || first.length < 4) return 'modified'
  const x = first[0] ?? ' '
  const y = first[1] ?? ' '
  if (x === '?' && y === '?') return 'untracked'
  return mapSingleStatusCode(section === 'staged' ? x : y)
}

export function collectThreadGitFileDiff(
  project: Project,
  thread: Thread,
  query: { readonly repoId: string; readonly path: string; readonly section: GitChangeSection }
): ThreadGitFileDiffResponse {
  const target = findTargetRepo(project, thread, query.repoId)
  const filePath = normalizeAndValidateRepoPath(target.repoPath, query.path)
  const status = detectFileStatus(target.repoPath, filePath, query.section)
  const workspaceFilePath = `${target.workspacePrefix}/${filePath}`

  if (query.section === 'unstaged' && status === 'untracked') {
    const preview = buildUntrackedPreview(target.repoPath, filePath)
    return {
      repoId: target.repoId,
      repoName: target.repoName,
      path: filePath,
      section: query.section,
      status,
      additions: preview.additions,
      deletions: 0,
      patch: preview.patch,
      truncated: preview.truncated,
      isBinary: preview.isBinary,
      workspaceFilePath
    }
  }

  const diffArgs =
    query.section === 'staged'
      ? ['diff', '--cached', '--no-color', '-U3', '--', filePath]
      : ['diff', '--no-color', '-U3', '--', filePath]
  const rawPatch = runGitSafe(target.repoPath, diffArgs) ?? ''
  const isBinary =
    /^Binary files .+ differ$/m.test(rawPatch) || /^GIT binary patch$/m.test(rawPatch)
  const truncated = rawPatch.length > MAX_PATCH_BYTES
  const patch = isBinary ? '' : truncated ? rawPatch.slice(0, MAX_PATCH_BYTES) : rawPatch
  const { additions, deletions } = isBinary ? { additions: 0, deletions: 0 } : countDiffLines(patch)

  return {
    repoId: target.repoId,
    repoName: target.repoName,
    path: filePath,
    section: query.section,
    status,
    additions,
    deletions,
    patch,
    truncated,
    isBinary,
    workspaceFilePath
  }
}
