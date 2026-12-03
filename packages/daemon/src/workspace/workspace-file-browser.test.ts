import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it } from 'vitest'
import {
  listWorkspaceDirectory,
  previewFile,
  readPreviewImage,
  saveFile
} from './workspace-file-browser.js'

it('browses linked directories by their workspace aliases and confines writes to mounted targets', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'cowoo-file-test-'))
  try {
    const root = join(temp, 'workspace'),
      repo = join(temp, 'repo'),
      outside = join(temp, 'outside')
    await Promise.all([mkdir(root), mkdir(repo), mkdir(outside)])
    await symlink(repo, join(root, 'repo'), 'dir')
    await symlink(outside, join(repo, 'external'), 'dir')
    await writeFile(join(repo, 'readme.md'), '# Project')
    await writeFile(join(outside, 'notes.md'), 'Notes')
    const workspace = { root, mounts: [{ name: 'repo', path: repo }] }
    expect((await listWorkspaceDirectory(workspace, 'repo')).map((e) => e.name)).toEqual([
      'external',
      'readme.md'
    ])
    for (const path of ['repo/../outside', outside])
      await expect(listWorkspaceDirectory(workspace, path)).rejects.toThrow()
    for (const path of [
      'readme.md',
      'repo/readme.md',
      './repo/readme.md',
      join(repo, 'readme.md')
    ]) {
      expect(await previewFile(workspace, path)).toMatchObject({
        workspacePath: 'repo/readme.md',
        content: '# Project'
      })
    }
    await symlink(repo, join(outside, 'back'), 'dir')
    expect(await listWorkspaceDirectory(workspace, 'repo/external')).toEqual([
      { name: 'notes.md', path: 'repo/external/notes.md', directory: false }
    ])
    await expect(listWorkspaceDirectory(workspace, 'repo/external/back')).rejects.toThrow('cycle')
    const alias = join(root, 'repo', 'external', 'notes.md')
    expect(await previewFile(workspace, 'repo/external/notes.md')).toMatchObject({
      path: alias,
      workspacePath: 'repo/external/notes.md',
      content: 'Notes'
    })
    await expect(
      saveFile(workspace, alias, { revision: 'any', content: 'Blocked' })
    ).rejects.toThrow('File outside workspace')
    const original = await previewFile(workspace, 'readme.md')
    if (!('revision' in original)) throw new Error('Expected text preview')
    const saved = await saveFile(workspace, original.path, {
      revision: original.revision,
      content: 'Edited'
    })
    await expect(previewFile(workspace, original.path)).resolves.toMatchObject({
      ...saved,
      content: 'Edited'
    })
    await expect(
      saveFile(workspace, original.path, { revision: original.revision, content: 'Lost update' })
    ).rejects.toThrow('changed on disk')
    expect(await previewFile(workspace, join(outside, 'notes.md'))).toMatchObject({
      path: await realpath(join(outside, 'notes.md')),
      workspacePath: null,
      content: 'Notes'
    })
    await expect(
      saveFile(workspace, join(outside, 'notes.md'), { content: 'Blocked', revision: 'any' })
    ).rejects.toThrow('File outside workspace')
    const second = { name: 'second', path: outside }
    await symlink(outside, join(root, second.name), 'dir')
    const multi = { root, mounts: [...workspace.mounts, second] }
    expect((await listWorkspaceDirectory(multi, '')).map((entry) => entry.path)).toEqual([
      'repo',
      'second'
    ])
    expect(await previewFile(multi, './second/notes.md')).toMatchObject({
      workspacePath: 'second/notes.md'
    })
    await expect(previewFile(multi, 'notes.md')).rejects.toThrow()
    await writeFile(join(repo, 'binary'), Buffer.from([1, 0, 2]))
    await expect(previewFile(workspace, 'binary')).resolves.toMatchObject({ kind: 'unsupported' })
    await expect(readPreviewImage(workspace, 'binary')).rejects.toThrow('Unsupported image')
    await writeFile(join(repo, 'picture.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
    await expect(previewFile(workspace, './repo/picture.svg')).resolves.toMatchObject({
      kind: 'image',
      workspacePath: 'repo/picture.svg'
    })
    expect((await readPreviewImage(workspace, './repo/picture.svg')).mime).toBe('image/svg+xml')
    await expect(previewFile(workspace, repo)).resolves.toMatchObject({ kind: 'unsupported' })
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
})
