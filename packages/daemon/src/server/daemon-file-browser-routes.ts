import { listSkillCatalog } from '../workspace/skill-catalog.js'
import { searchWorkspaceMentions } from '../workspace/workspace-mention-search.js'
import { SaveFileInputSchema } from '@cowoo/shared'
import type { Hono } from 'hono'
import type { ProjectRepository } from '../db/project-repository.js'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import { readJsonBody } from './daemon-route-helpers.js'
import {
  readPreviewImage,
  FileEditConflict,
  saveFile,
  fileWorkspace,
  listWorkspaceDirectory,
  previewFile
} from '../workspace/workspace-file-browser.js'

export function registerFileBrowserRoutes(
  app: Hono,
  paths: CowooPaths,
  repository: ProjectRepository
): void {
  app.get('/api/settings/skills', async (c) => {
    const projectId = c.req.query('projectId')
    const threadId = c.req.query('threadId')
    if (!projectId && !threadId) return c.json(await listSkillCatalog([]))
    const project = projectId ? repository.getProjectById(projectId) : null
    const thread = threadId ? repository.getThreadById(threadId) : null
    if (!project || (threadId && thread?.projectId !== project.id))
      return c.json({ error: 'Workspace not found' }, 404)
    return c.json(
      await listSkillCatalog(fileWorkspace(paths, project, thread).mounts.map((m) => m.path))
    )
  })
  app.on(['GET', 'PUT'], '/api/projects/:projectId/files/:operation', async (c) => {
    const project = repository.getProjectById(c.req.param('projectId'))
    const threadId = c.req.query('threadId')
    const thread = threadId ? repository.getThreadById(threadId) : null
    if (!project || (threadId && thread?.projectId !== project.id))
      return c.json({ error: 'Workspace not found' }, 404)
    const workspace = fileWorkspace(paths, project, thread)
    const path = c.req.query('path') ?? ''
    try {
      if (c.req.method === 'PUT') {
        if (!path || c.req.param('operation') !== 'preview')
          return c.json({ error: 'Invalid file request' }, 400)
        const body = await readJsonBody(c)
        if (!body) return c.json({ error: 'Invalid JSON body' }, 400)
        const parsed = SaveFileInputSchema.safeParse(body)
        if (!parsed.success) return c.json({ error: 'Invalid file edit' }, 400)
        return c.json(await saveFile(workspace, path, parsed.data))
      }
      if (c.req.param('operation') === 'image' && path) {
        const { bytes, mime } = await readPreviewImage(workspace, path)
        return c.body(new Uint8Array(bytes), 200, {
          'Content-Type': mime,
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; sandbox"
        })
      }
      if (c.req.param('operation') === 'mentions')
        return c.json(await searchWorkspaceMentions(workspace, path, c.req.raw.signal))
      if (c.req.param('operation') === 'tree')
        return c.json({ entries: await listWorkspaceDirectory(workspace, path) })
      if (c.req.param('operation') === 'preview' && path)
        return c.json(await previewFile(workspace, path))
      return c.json({ error: 'Invalid file request' }, 400)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        return c.json({ error: 'File not found' }, 404)
      if (error instanceof FileEditConflict) return c.json({ error: error.message }, 409)
      return c.json({ error: error instanceof Error ? error.message : 'File unavailable' }, 400)
    }
  })
}
