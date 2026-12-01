import type { EngineKind, UpdateEngineCliSettingsInput } from '@cowoo/shared'
import { RefreshCw } from 'lucide-react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { EngineCliRow } from './EngineCliRow'
import { SettingsGroup, SettingsSection } from './SettingsGroup'

export function EnginesSettingsSection() {
  const { t } = useTranslation()
  const engines = useEngineSettingsStore((s) => s.engines)
  const engineSettings = useEngineSettingsStore((s) => s.engineSettings)
  const modelCatalogs = useEngineSettingsStore((s) => s.modelCatalogs)
  const refreshing = useEngineSettingsStore((s) => s.refreshing)
  const updateEngineSettings = useEngineSettingsStore((s) => s.updateEngineSettings)
  const refreshEngines = useEngineSettingsStore((s) => s.refreshEngines)

  const handleRefresh = useCallback(() => {
    const daemon = useWorkspaceStore.getState().daemon
    if (daemon) {
      void refreshEngines(daemon)
    }
  }, [refreshEngines])

  const handleUpdate = useCallback(
    async (engine: EngineKind, patch: UpdateEngineCliSettingsInput) => {
      const daemon = useWorkspaceStore.getState().daemon
      if (daemon) {
        await updateEngineSettings(daemon, engine, patch)
      }
    },
    [updateEngineSettings]
  )

  const installed = engines.filter((engine) => engine.available)
  const additional = engines.filter((engine) => !engine.available)

  return (
    <SettingsSection
      title={t('settings.agentsClisNav', 'Agents & CLIs')}
      description={t(
        'settings.enginesHelp',
        'Manage locally installed coding CLIs, enable or disable engines, and configure launch overrides without storing third-party API keys.'
      )}
      headerAction={
        <Button variant="secondary" size="sm" disabled={refreshing} onClick={handleRefresh}>
          <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
          <span>{t('settings.refreshClis', 'Refresh')}</span>
        </Button>
      }
    >
      {installed.length > 0 && (
        <SettingsGroup
          title={t('settings.installedClis', 'Installed on this machine')}
          description={t(
            'settings.installedClisDesc',
            'Detected in PATH or configured via a custom executable path. Click a row to edit parameters.'
          )}
        >
          {installed.map((probe) => (
            <EngineCliRow
              key={probe.engine}
              probe={probe}
              settings={engineSettings[probe.engine]}
              catalog={modelCatalogs[probe.engine]}
              onUpdate={(patch) => handleUpdate(probe.engine, patch)}
            />
          ))}
        </SettingsGroup>
      )}

      {additional.length > 0 && (
        <SettingsGroup
          title={t('settings.supportedClis', 'Additional supported CLIs')}
          description={t(
            'settings.supportedClisDesc',
            'Install a CLI locally or expand a row to point Cowoo at a custom binary.'
          )}
        >
          {additional.map((probe) => (
            <EngineCliRow
              key={probe.engine}
              probe={probe}
              settings={engineSettings[probe.engine]}
              catalog={modelCatalogs[probe.engine]}
              onUpdate={(patch) => handleUpdate(probe.engine, patch)}
            />
          ))}
        </SettingsGroup>
      )}
    </SettingsSection>
  )
}
