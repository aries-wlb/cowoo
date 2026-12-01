import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  createDefaultEngineCliSettings,
  EngineCliSettingsSchema,
  type AllEngineCliSettings,
  type EngineCliSettings,
  type EngineKind,
  type UpdateEngineCliSettingsInput
} from '@cowoo/shared'
import type { CowooPaths } from '../paths/cowoo-paths.js'

const ENGINE_KINDS: readonly EngineKind[] = ['claude', 'codex', 'antigravity', 'acp_custom']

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
      for (const engine of ENGINE_KINDS) {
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

  getAll(): AllEngineCliSettings {
    return {
      claude: { ...this.cached.claude, env: { ...this.cached.claude.env } },
      codex: { ...this.cached.codex, env: { ...this.cached.codex.env } },
      antigravity: { ...this.cached.antigravity, env: { ...this.cached.antigravity.env } },
      acp_custom: { ...this.cached.acp_custom, env: { ...this.cached.acp_custom.env } }
    }
  }

  get(engine: EngineKind): EngineCliSettings {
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
