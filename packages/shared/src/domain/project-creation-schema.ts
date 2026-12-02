import { z } from 'zod'
import { AgentSchema } from './agent-schema.js'
import { ProjectSchema } from './project-schema.js'
import { ThreadSchema } from './thread-schema.js'

export const CreateProjectResultSchema = z.object({
  project: ProjectSchema,
  manager: AgentSchema,
  thread: ThreadSchema
})
export type CreateProjectResult = z.infer<typeof CreateProjectResultSchema>
