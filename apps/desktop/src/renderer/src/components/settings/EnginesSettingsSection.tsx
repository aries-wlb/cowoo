import type { EngineKind, UpdateEngineCliSettingsInput } from '@cowoo/shared'
import { RefreshCw } from 'lucide-react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { AddCustomEngineButton } from './AddCustomEngineButton'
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

  const listed = engines.filter(
    ({ engine }) => engine !== 'acp_custom' || engineSettings[engine]?.executableOverride.trim()
  )
  const installed = listed.filter((engine) => engine.available)
  const additional = listed.filter((engine) => !engine.available)

  return (
    <SettingsSection
      title={t('settings.agentsClisNav', 'Agent Engines')}
      headerAction={
        <div className="flex items-center gap-2">
          <AddCustomEngineButton />
          <Button variant="secondary" size="sm" disabled={refreshing} onClick={handleRefresh}>
            <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
            <span>{t('settings.refreshClis', 'Refresh')}</span>
          </Button>
        </div>
      }
    >
      {installed.length > 0 && (
        <SettingsGroup title={t('settings.installedClis', 'Installed on this machine')}>
          {installed.map((probe) => (
            <EngineCliRow
              key={probe.engine}
              probe={probe}
              settings={engineSettings[probe.engine]!}
              catalog={modelCatalogs[probe.engine]}
              onUpdate={(patch) => handleUpdate(probe.engine, patch)}
            />
          ))}
        </SettingsGroup>
      )}

      {additional.length > 0 && (
        <SettingsGroup title={t('settings.supportedClis', 'Additional supported CLIs')}>
          {additional.map((probe) => (
            <EngineCliRow
              key={probe.engine}
              probe={probe}
              settings={engineSettings[probe.engine]!}
              catalog={modelCatalogs[probe.engine]}
              onUpdate={(patch) => handleUpdate(probe.engine, patch)}
            />
          ))}
        </SettingsGroup>
      )}
    </SettingsSection>
  )
}
