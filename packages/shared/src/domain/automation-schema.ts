import { z } from 'zod'
import { TurnReasoningSchema } from './turn-reasoning-schema.js'
import { EngineKindSchema } from './agent-schema.js'

export const AutomationRunStatusSchema = z.enum(['running', 'done', 'error'])
export type AutomationRunStatus = z.infer<typeof AutomationRunStatusSchema>

export const AutomationCreatorSchema = z.enum(['user', 'agent'])
export type AutomationCreator = z.infer<typeof AutomationCreatorSchema>

export const AutomationSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1).nullable(),
  name: z.string().min(1).max(120),
  prompt: z.string().min(1),
  engine: EngineKindSchema,
  model: z.string().nullable(),
  reasoning: TurnReasoningSchema.nullish(),
  schedule: z.string().min(1).max(100),
  enabled: z.boolean(),
  lastRunAt: z.number().int().nullable(),
  lastRunStatus: AutomationRunStatusSchema.nullable(),
  lastRunSummary: z.string().nullable(),
  nextRunAt: z.number().int().nullable(),
  createdBy: AutomationCreatorSchema,
  createdAt: z.number().int(),
  updatedAt: z.number().int()
})
export type Automation = z.infer<typeof AutomationSchema>

export const AutomationRunSchema = z.object({
  id: z.string().min(1),
  automationId: z.string().min(1),
  status: AutomationRunStatusSchema,
  output: z.string(),
  errorMessage: z.string().nullable(),
  startedAt: z.number().int(),
  completedAt: z.number().int().nullable()
})
export type AutomationRun = z.infer<typeof AutomationRunSchema>

export const CreateAutomationInputSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(1).max(120),
  prompt: z.string().trim().min(1),
  engine: EngineKindSchema,
  model: z.string().trim().min(1).nullable().optional(),
  reasoning: TurnReasoningSchema.nullish(),
  schedule: z.string().trim().min(1).max(100),
  enabled: z.boolean().optional(),
  createdBy: AutomationCreatorSchema.optional()
})
export type CreateAutomationInput = z.infer<typeof CreateAutomationInputSchema>

export const UpdateAutomationInputSchema = z.object({
  projectId: z.string().min(1).nullable().optional(),
  name: z.string().trim().min(1).max(120).optional(),
  prompt: z.string().trim().min(1).optional(),
  engine: EngineKindSchema.optional(),
  model: z.string().trim().min(1).nullable().optional(),
  reasoning: TurnReasoningSchema.nullish(),
  schedule: z.string().trim().min(1).max(100).optional(),
  enabled: z.boolean().optional()
})
export type UpdateAutomationInput = z.infer<typeof UpdateAutomationInputSchema>
