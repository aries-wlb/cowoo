import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import {
  ExternalSessionSettingsSchema,
  type ExternalSessionGroupKey,
  type ExternalSessionSettings,
  type UpdateExternalSessionSettingsInput
} from '@cowoo/shared'
import type { CowooPaths } from '../paths/cowoo-paths.js'

const DEFAULT_SETTINGS: ExternalSessionSettings = {
  enabledGroups: {
    codex: true,
    cursor: true,
    antigravity: true,
    claude: true
  },
  accessPolicy: 'referenced_only'
}

export class ExternalSessionSettingsStore {
  private readonly filePath: string
  private cached: ExternalSessionSettings

  constructor(paths: CowooPaths) {
    this.filePath = join(paths.rootDir, 'external-session-settings.json')
    this.cached = this.loadFromDisk()
  }

  private loadFromDisk(): ExternalSessionSettings {
    if (!existsSync(this.filePath)) {
      return {
        enabledGroups: { ...DEFAULT_SETTINGS.enabledGroups },
        accessPolicy: DEFAULT_SETTINGS.accessPolicy
      }
    }
    try {
      const raw = JSON.parse(readFileSync(this.filePath, 'utf8'))
      const parsed = ExternalSessionSettingsSchema.safeParse(raw)
      if (parsed.success) {
        return {
          enabledGroups: { ...DEFAULT_SETTINGS.enabledGroups, ...parsed.data.enabledGroups },
          accessPolicy: parsed.data.accessPolicy
        }
      }
    } catch {
      // Fall back to defaults on corrupted file.
    }
    return {
      enabledGroups: { ...DEFAULT_SETTINGS.enabledGroups },
      accessPolicy: DEFAULT_SETTINGS.accessPolicy
    }
  }

  get(): ExternalSessionSettings {
    return {
      enabledGroups: { ...this.cached.enabledGroups },
      accessPolicy: this.cached.accessPolicy
    }
  }

  isGroupEnabled(group: ExternalSessionGroupKey): boolean {
    return this.cached.enabledGroups[group] !== false
  }

  update(patch: UpdateExternalSessionSettingsInput): ExternalSessionSettings {
    const next: ExternalSessionSettings = {
      enabledGroups: {
        ...this.cached.enabledGroups,
        ...patch.enabledGroups
      },
      accessPolicy: patch.accessPolicy ?? this.cached.accessPolicy
    }
    this.cached = next
    mkdirSync(dirname(this.filePath), { recursive: true })
    const tmpPath = `${this.filePath}.tmp-${process.pid}-${Date.now()}`
    writeFileSync(tmpPath, JSON.stringify(next, null, 2), { encoding: 'utf8', mode: 0o600 })
    renameSync(tmpPath, this.filePath)
    return this.get()
  }
}
