import { constants } from 'node:fs'
import { open, readdir, readFile, realpath, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { parse } from 'yaml'
import type { SkillCatalogEntry, SkillDocument } from '@cowoo/shared'

const MAX_SKILL_DOC_BYTES = 512 * 1024

function parseFrontmatter(text: string): { name?: string; description?: string } {
  const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text)
  if (!header) return {}
  try {
    const meta = parse(header[1]!, { schema: 'failsafe', maxAliasCount: 0 })
    return {
      name: typeof meta?.name === 'string' ? meta.name.trim() : undefined,
      description: typeof meta?.description === 'string' ? meta.description.trim() : undefined
    }
  } catch {
    return {}
  }
}

async function readMetadata(path: string): Promise<{ name?: string; description?: string } | null> {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK).catch(() => null)
  if (!file) return null
  try {
    if (!(await file.stat()).isFile()) return null
    const buffer = Buffer.alloc(16384)
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0)
    return parseFrontmatter(buffer.toString('utf8', 0, bytesRead))
  } catch {
    return {}
  } finally {
    await file.close()
  }
}

export interface ListSkillCatalogOptions {
  readonly userRoot?: string
  readonly scopeFilter?: 'all' | 'user' | 'workspace'
  readonly isEnabled?: (canonicalPath: string) => boolean
}

export async function listSkillCatalog(
  workspaceRoots: readonly string[],
  optionsOrUserRoot: string | ListSkillCatalogOptions = homedir()
): Promise<SkillCatalogEntry[]> {
  const options: ListSkillCatalogOptions =
    typeof optionsOrUserRoot === 'string' ? { userRoot: optionsOrUserRoot } : optionsOrUserRoot
  const userRoot = options.userRoot ?? homedir()
  const scopeFilter = options.scopeFilter ?? 'all'
  const isEnabled = options.isEnabled ?? (() => true)

  const roots = [
    ...(scopeFilter !== 'user'
      ? workspaceRoots.map((root) => ({ root, scope: 'workspace' as const }))
      : []),
    ...(scopeFilter !== 'workspace' ? [{ root: userRoot, scope: 'user' as const }] : [])
  ]
  const groups = await Promise.all(
    roots.flatMap(({ root, scope }) =>
      ['.agents', '.claude', '.codex'].map(async (provider) => {
        const dir = join(root, provider, 'skills')
        const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
        return Promise.all(
          entries
            .filter((e) => e.isDirectory() || e.isSymbolicLink())
            .map(async (e) => {
              const path = join(dir, e.name, 'SKILL.md')
              const canonical = await realpath(path).catch(() => null)
              if (!canonical) return null
              const metadata = await readMetadata(canonical)
              if (!metadata) return null
              return {
                canonical,
                entry: {
                  name: metadata.name || e.name,
                  description: metadata.description || '',
                  scope,
                  path,
                  enabled: isEnabled(canonical)
                }
              }
            })
        )
      })
    )
  )
  const unique = new Map<string, SkillCatalogEntry>()
  for (const item of groups.flat())
    if (item && !unique.has(item.canonical)) unique.set(item.canonical, item.entry)
  return [...unique.values()].toSorted(
    (a, b) => a.name.localeCompare(b.name) || a.path.localeCompare(b.path)
  )
}

export async function readSkillDocument(
  skillPath: string,
  options: {
    readonly scope?: 'user' | 'workspace'
    readonly isEnabled?: (canonicalPath: string) => boolean
  } = {}
): Promise<SkillDocument> {
  const canonical = await realpath(skillPath)
  if (basename(canonical) !== 'SKILL.md') {
    throw new Error('Invalid skill file path')
  }
  const info = await stat(canonical)
  if (!info.isFile() || info.size > MAX_SKILL_DOC_BYTES) {
    throw new Error('Skill file unavailable')
  }
  const content = await readFile(canonical, 'utf8')
  const metadata = parseFrontmatter(content)
  const folderName = basename(dirname(skillPath)) || basename(dirname(canonical))
  const isEnabled = options.isEnabled ?? (() => true)
  return {
    name: metadata.name || folderName,
    description: metadata.description || '',
    scope: options.scope ?? 'user',
    path: skillPath,
    enabled: isEnabled(canonical),
    content
  }
}
