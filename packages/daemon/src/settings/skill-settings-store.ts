import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { CowooPaths } from '../paths/cowoo-paths.js'

interface PersistedSkillSettings {
  disabledPaths: string[]
}

function canonicalizeSkillPath(skillPath: string): string {
  try {
    return realpathSync(skillPath)
  } catch {
    return skillPath
  }
}

export class SkillSettingsStore {
  private readonly filePath: string
  private readonly disabledPaths: Set<string>

  constructor(paths: CowooPaths) {
    this.filePath = join(paths.rootDir, 'skill-settings.json')
    this.disabledPaths = this.loadFromDisk()
  }

  private loadFromDisk(): Set<string> {
    if (!existsSync(this.filePath)) return new Set()
    try {
      const raw = JSON.parse(readFileSync(this.filePath, 'utf8')) as Partial<PersistedSkillSettings>
      if (!Array.isArray(raw.disabledPaths)) return new Set()
      return new Set(
        raw.disabledPaths
          .filter((item): item is string => typeof item === 'string' && item.length > 0)
          .map(canonicalizeSkillPath)
      )
    } catch {
      return new Set()
    }
  }

  private persist(): void {
    mkdirSync(dirname(this.filePath), { recursive: true })
    const payload: PersistedSkillSettings = {
      disabledPaths: [...this.disabledPaths].toSorted((a, b) => a.localeCompare(b))
    }
    writeFileSync(this.filePath, JSON.stringify(payload, null, 2), { mode: 0o600 })
  }

  isEnabled(skillPath: string): boolean {
    return !this.disabledPaths.has(canonicalizeSkillPath(skillPath))
  }

  setEnabled(skillPath: string, enabled: boolean): boolean {
    const canonical = canonicalizeSkillPath(skillPath)
    if (enabled) {
      this.disabledPaths.delete(canonical)
    } else {
      this.disabledPaths.add(canonical)
    }
    this.persist()
    return enabled
  }
}
