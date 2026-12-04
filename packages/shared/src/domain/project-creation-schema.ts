import { z } from 'zod'
import { SupportedUiLocaleSchema } from '../i18n/ui-locale.js'
import { AgentSchema } from './agent-schema.js'
import { ProjectSchema } from './project-schema.js'
import { ThreadSchema } from './thread-schema.js'

export const CreateProjectResultSchema = z.object({
  project: ProjectSchema,
  manager: AgentSchema,
  thread: ThreadSchema,
  hasContent: z.boolean()
})
export type CreateProjectResult = z.infer<typeof CreateProjectResultSchema>

export const StartProjectFamiliarizationInputSchema = z.object({
  language: SupportedUiLocaleSchema.default('en')
})
