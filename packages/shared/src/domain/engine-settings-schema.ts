import { z } from 'zod'
import { TurnReasoningSchema } from './turn-reasoning-schema.js'
import { CustomEngineNameSchema, EngineKindSchema, mapEngineKinds } from './agent-schema.js'

export const EngineCliSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  executableOverride: z.string().trim().default(''),
  extraArgs: z.string().trim().default(''),
  defaultModel: z.string().trim().min(1).nullable().default(null),
  defaultReasoning: TurnReasoningSchema.nullish(),
  autoApprove: z.boolean().default(true),
  env: z.record(z.string(), z.string()).default({})
})
export type EngineCliSettings = z.infer<typeof EngineCliSettingsSchema>

export const UpdateEngineCliSettingsInputSchema = z.object({
  enabled: z.boolean().optional(),
  executableOverride: z.string().trim().optional(),
  extraArgs: z.string().trim().optional(),
  defaultModel: z.string().trim().min(1).nullable().optional(),
  defaultReasoning: TurnReasoningSchema.nullish(),
  autoApprove: z.boolean().optional(),
  env: z.record(z.string(), z.string()).optional()
})
export type UpdateEngineCliSettingsInput = z.infer<typeof UpdateEngineCliSettingsInputSchema>

export const AllEngineCliSettingsSchema = z.record(EngineKindSchema, EngineCliSettingsSchema)
export type AllEngineCliSettings = Record<z.infer<typeof EngineKindSchema>, EngineCliSettings>

export function createDefaultEngineCliSettings(): AllEngineCliSettings {
  return mapEngineKinds((engine) =>
    EngineCliSettingsSchema.parse({ enabled: engine !== 'acp_custom' })
  )
}

export const CreateCustomEngineSchema = z.object({
  name: CustomEngineNameSchema,
  executableOverride: z.string().trim().min(1),
  extraArgs: z.string().trim().default(''),
  env: EngineCliSettingsSchema.shape.env
})
export type CreateCustomEngineInput = z.infer<typeof CreateCustomEngineSchema>

export const EngineOrderInputSchema = z.object({
  order: z
    .array(EngineKindSchema)
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length)
})
