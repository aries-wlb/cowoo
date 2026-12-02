import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { listSkillCatalog, readSkillDocument } from './skill-catalog.js'

async function skill(root: string, name: string, text: string) {
  const folder = join(root, '.agents/skills', name)
  await mkdir(folder, { recursive: true })
  const path = join(folder, 'SKILL.md')
  await writeFile(path, text)
  return path
}

it('reads immediate workspace and user skill metadata and deduplicates linked installations', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'cowoo-catalog-'))
  const repo = join(dir, 'repo'),
    user = join(dir, 'user')
  try {
    const path = await skill(
      repo,
      'implementation',
      '\uFEFF---\r\nname: "Project review"\r\ndescription: >-\r\n  Review changes\r\n  before shipping.\r\n---\r\nBody'
    )
    const fallback = await skill(user, 'fallback', '# No metadata')
    await skill(repo, 'collection/nested', '---\nname: Nested\n---')
    await skill(join(repo, 'subproject'), 'hidden', '---\nname: Hidden\n---')
    await mkdir(join(user, '.codex/skills'), { recursive: true })
    await symlink(
      join(repo, '.agents/skills/implementation'),
      join(user, '.codex/skills', 'alias'),
      'dir'
    )
    const entries = await listSkillCatalog([repo], user)
    expect(entries).toEqual([
      { name: 'fallback', description: '', scope: 'user', path: fallback, enabled: true },
      {
        name: 'Project review',
        description: 'Review changes before shipping.',
        scope: 'workspace',
        path,
        enabled: true
      }
    ])
    expect(await listSkillCatalog([repo], { userRoot: user, scopeFilter: 'workspace' })).toEqual([
      {
        name: 'Project review',
        description: 'Review changes before shipping.',
        scope: 'workspace',
        path,
        enabled: true
      }
    ])
    expect((await listSkillCatalog([], user)).every((entry) => entry.scope === 'user')).toBe(true)
    const doc = await readSkillDocument(path, { scope: 'workspace', isEnabled: () => false })
    expect(doc).toMatchObject({
      name: 'Project review',
      description: 'Review changes before shipping.',
      scope: 'workspace',
      enabled: false
    })
    expect(doc.content).toContain('Body')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
