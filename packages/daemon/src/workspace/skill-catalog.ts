import { constants } from 'node:fs'
import { open, readdir, realpath } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'yaml'
import { type SkillCatalogEntry } from '@cowoo/shared'

async function readMetadata(path: string): Promise<{ name?: string; description?: string } | null> {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK).catch(() => null)
  if (!file) return null
  try {
    if (!(await file.stat()).isFile()) return null
    const buffer = Buffer.alloc(16384)
    const { bytesRead } = await file.read(buffer, 0, buffer.length, 0)
    const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(
      buffer.toString('utf8', 0, bytesRead)
    )
    if (!header) return {}
    const meta = parse(header[1]!, { schema: 'failsafe', maxAliasCount: 0 })
    return {
      name: typeof meta?.name === 'string' ? meta.name.trim() : undefined,
      description: typeof meta?.description === 'string' ? meta.description.trim() : undefined
    }
  } catch {
    return {}
  } finally {
    await file.close()
  }
}

export async function listSkillCatalog(
  workspaceRoots: readonly string[],
  userRoot = homedir()
): Promise<SkillCatalogEntry[]> {
  const roots = [
    ...workspaceRoots.map((root) => ({ root, scope: 'workspace' as const })),
    { root: userRoot, scope: 'user' as const }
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
                  path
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
