import {
  EngineKindSchema,
  InspectPathsInputSchema,
  UpdateEngineCliSettingsInputSchema,
  UpdateProjectInputSchema
} from '@cowoo/shared'
import type { Hono } from 'hono'
import type { ProjectRepository } from '../db/project-repository.js'
import { probeInstalledEngines } from '../engines/engine-cli-probe.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import { inspectRepoPaths } from '../workspace/workspace-provisioner.js'

export function registerProjectAndSettingsRoutes(
  app: Hono,
  repository: ProjectRepository,
  engineSettingsStore: EngineSettingsStore
): void {
  app.post('/api/projects/inspect-paths', async (c) => {
    const parsed = InspectPathsInputSchema.safeParse(await c.req.json())
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      return c.json({ repos: inspectRepoPaths(parsed.data.paths) })
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.patch('/api/projects/:projectId', async (c) => {
    const parsed = UpdateProjectInputSchema.safeParse(await c.req.json())
    if (!parsed.success) {
      return c.json({ error: parsed.error.flatten() }, 400)
    }
    try {
      const updated = repository.updateProject(c.req.param('projectId'), parsed.data)
      if (!updated) {
        return c.json({ error: 'Project not found' }, 404)
      }
      return c.json({ project: updated })
    } catch (error) {
      return c.json({ error: error instanceof Error ? error.message : String(error) }, 400)
    }
  })

  app.get('/api/settings/engines', async (c) => {
    const settings = engineSettingsStore.getAll()
    const engines = await probeInstalledEngines(settings)
    return c.json({ settings, engines })
  })

  app.patch('/api/settings/engines/:engine', async (c) => {
    const engineParsed = EngineKindSchema.safeParse(c.req.param('engine'))
    if (!engineParsed.success) {
      return c.json({ error: 'Unsupported engine kind' }, 400)
    }
    const bodyParsed = UpdateEngineCliSettingsInputSchema.safeParse(await c.req.json())
    if (!bodyParsed.success) {
      return c.json({ error: bodyParsed.error.flatten() }, 400)
    }
    engineSettingsStore.update(engineParsed.data, bodyParsed.data)
    const settings = engineSettingsStore.getAll()
    const engines = await probeInstalledEngines(settings)
    return c.json({ settings, engines })
  })

  app.post('/api/engines/refresh', async (c) => {
    const settings = engineSettingsStore.getAll()
    const engines = await probeInstalledEngines(settings)
    return c.json({ settings, engines })
  })
}
