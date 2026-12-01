import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveCowooPaths } from '../paths/cowoo-paths.js'
import { EngineSettingsStore } from './engine-settings-store.js'

describe('EngineSettingsStore', () => {
  it('returns sensible defaults and persists per-engine updates across reloads', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cowoo-engine-settings-'))
    try {
      const paths = resolveCowooPaths(dir)
      const store = new EngineSettingsStore(paths)
      expect(store.get('claude').enabled).toBe(true)
      expect(store.get('acp_custom').enabled).toBe(false)

      store.update('claude', {
        enabled: false,
        executableOverride: '/custom/bin/claude',
        extraArgs: '--verbose',
        defaultModel: 'auto/gpt-6.1-terra',
        autoApprove: false,
        env: { FOO: 'bar' }
      })

      const reloaded = new EngineSettingsStore(paths)
      expect(reloaded.get('claude')).toEqual({
        enabled: false,
        executableOverride: '/custom/bin/claude',
        extraArgs: '--verbose',
        defaultModel: 'auto/gpt-6.1-terra',
        autoApprove: false,
        env: { FOO: 'bar' }
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
