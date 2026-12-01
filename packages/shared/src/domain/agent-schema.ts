import { z } from 'zod'

export const AgentScopeSchema = z.enum(['project', 'global', 'builtin'])
export type AgentScope = z.infer<typeof AgentScopeSchema>

export const EngineKindSchema = z.enum(['claude', 'codex', 'antigravity', 'acp_custom'])
export type EngineKind = z.infer<typeof EngineKindSchema>

export const TransportKindSchema = z.enum(['claude-sdk', 'codex-app-server', 'acp'])
export type TransportKind = z.infer<typeof TransportKindSchema>

export const AgentSchema = z.object({
  id: z.string().min(1),
  scope: AgentScopeSchema,
  projectId: z.string().nullable(),
  name: z.string().min(1),
  scopeSummary: z.string(),
  engine: EngineKindSchema,
  transport: TransportKindSchema,
  model: z.string().nullable(),
  config: z.record(z.string(), z.unknown()),
  createdAt: z.number().int(),
  updatedAt: z.number().int()
})
export type Agent = z.infer<typeof AgentSchema>

export const CreateAgentInputSchema = z.object({
  scope: z.enum(['project', 'global']),
  projectId: z.string().nullable().default(null),
  name: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Agent name may only contain letters, digits, hyphens, and underscores'),
  engine: EngineKindSchema,
  model: z.string().trim().min(1).nullable().default(null),
  learnPrompt: z.string().trim().optional(),
  config: z.record(z.string(), z.unknown()).default({})
})
export type CreateAgentInput = z.infer<typeof CreateAgentInputSchema>

export const EngineProbeStatusSchema = z.object({
  engine: EngineKindSchema,
  transport: TransportKindSchema,
  available: z.boolean(),
  executablePath: z.string().nullable(),
  version: z.string().nullable()
})
export type EngineProbeStatus = z.infer<typeof EngineProbeStatusSchema>

export const EngineModelOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().optional(),
  contextWindow: z.number().int().positive().optional()
})
export type EngineModelOption = z.infer<typeof EngineModelOptionSchema>

export const EngineModelCatalogSchema = z.object({
  engine: EngineKindSchema,
  defaultModel: z.string().nullable(),
  models: z.array(EngineModelOptionSchema)
})
export type EngineModelCatalog = z.infer<typeof EngineModelCatalogSchema>

export const UpdateAgentInputSchema = z.object({
  model: z.string().trim().min(1).nullable().optional(),
  engine: EngineKindSchema.optional()
})
export type UpdateAgentInput = z.infer<typeof UpdateAgentInputSchema>
