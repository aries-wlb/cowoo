import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  createDefaultEngineCliSettings,
  EngineKindSchema,
  EngineCliSettingsSchema,
  type CreateCustomEngineInput,
  type AllEngineCliSettings,
  type EngineCliSettings,
  type EngineKind,
  type UpdateEngineCliSettingsInput
} from '@cowoo/shared'
import type { CowooPaths } from '../paths/cowoo-paths.js'

export class EngineSettingsStore {
  private readonly filePath: string
  private cached: AllEngineCliSettings

  constructor(paths: CowooPaths) {
    this.filePath = join(paths.rootDir, 'engine-settings.json')
    this.cached = this.loadFromDisk()
  }

  private loadFromDisk(): AllEngineCliSettings {
    const defaults = createDefaultEngineCliSettings()
    if (!existsSync(this.filePath)) {
      return defaults
    }
    try {
      const raw = JSON.parse(readFileSync(this.filePath, 'utf8')) as Record<string, unknown>
      for (const key of Object.keys(raw)) {
        const id = EngineKindSchema.safeParse(key)
        if (!id.success) continue
        const engine = id.data
        const entry = raw[engine]
        if (entry && typeof entry === 'object') {
          const parsed = EngineCliSettingsSchema.safeParse({
            ...defaults[engine],
            ...(entry as Record<string, unknown>)
          })
          if (parsed.success) {
            defaults[engine] = parsed.data
          }
        }
      }
      return defaults
    } catch {
      return defaults
    }
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true })
    writeFileSync(this.filePath, JSON.stringify(this.cached, null, 2), { mode: 0o600 })
  }

  createCustom(input: CreateCustomEngineInput): boolean {
    const engine = `custom:${input.name}` as const
    if (this.cached[engine]) return false
    this.update(engine, {
      executableOverride: input.executableOverride,
      extraArgs: input.extraArgs,
      env: input.env
    })
    return true
  }

  getAll(): AllEngineCliSettings {
    return structuredClone(this.cached)
  }

  get(engine: EngineKind): EngineCliSettings {
    if (!this.cached[engine]) throw new Error(`Unknown engine: ${engine}`)
    return { ...this.cached[engine], env: { ...this.cached[engine].env } }
  }

  update(engine: EngineKind, patch: UpdateEngineCliSettingsInput): EngineCliSettings {
    const current = this.cached[engine]
    const next = EngineCliSettingsSchema.parse({
      ...current,
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
      ...(patch.executableOverride !== undefined
        ? { executableOverride: patch.executableOverride }
        : {}),
      ...(patch.extraArgs !== undefined ? { extraArgs: patch.extraArgs } : {}),
      ...(patch.defaultModel !== undefined ? { defaultModel: patch.defaultModel } : {}),
      ...(patch.autoApprove !== undefined ? { autoApprove: patch.autoApprove } : {}),
      ...(patch.env !== undefined ? { env: patch.env } : {})
    })
    this.cached[engine] = next
    this.persist()
    return this.get(engine)
  }
}
