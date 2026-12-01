import { z } from 'zod'
import { EngineKindSchema } from './agent-schema.js'

export const EngineCliSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  executableOverride: z.string().trim().default(''),
  extraArgs: z.string().trim().default(''),
  defaultModel: z.string().trim().min(1).nullable().default(null),
  autoApprove: z.boolean().default(true),
  env: z.record(z.string(), z.string()).default({})
})
export type EngineCliSettings = z.infer<typeof EngineCliSettingsSchema>

export const UpdateEngineCliSettingsInputSchema = z.object({
  enabled: z.boolean().optional(),
  executableOverride: z.string().trim().optional(),
  extraArgs: z.string().trim().optional(),
  defaultModel: z.string().trim().min(1).nullable().optional(),
  autoApprove: z.boolean().optional(),
  env: z.record(z.string(), z.string()).optional()
})
export type UpdateEngineCliSettingsInput = z.infer<typeof UpdateEngineCliSettingsInputSchema>

export const AllEngineCliSettingsSchema = z.record(EngineKindSchema, EngineCliSettingsSchema)
export type AllEngineCliSettings = Record<z.infer<typeof EngineKindSchema>, EngineCliSettings>

export function createDefaultEngineCliSettings(): AllEngineCliSettings {
  const base: EngineCliSettings = {
    enabled: true,
    executableOverride: '',
    extraArgs: '',
    defaultModel: null,
    autoApprove: true,
    env: {}
  }
  return {
    claude: { ...base, env: {} },
    codex: { ...base, env: {} },
    antigravity: { ...base, env: {} },
    acp_custom: { ...base, enabled: false, env: {} }
  }
}
