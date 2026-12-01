import type { EngineProbeStatus } from '@cowoo/shared'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/class-names'
import { SettingsGroup } from './SettingsGroup'

interface EnginesSettingsSectionProps {
  readonly engines: readonly EngineProbeStatus[]
}

export function EnginesSettingsSection({ engines }: EnginesSettingsSectionProps) {
  const { t } = useTranslation()

  return (
    <SettingsGroup
      title={t('settings.engines', 'Detected Coding Engines')}
      description={t(
        'settings.enginesHelp',
        'Cowoo uses your locally installed CLIs directly without storing third-party API keys.'
      )}
    >
      {engines.map((engine) => (
        <div
          key={engine.engine}
          className="flex min-h-[52px] items-center justify-between gap-4 px-5 py-3"
        >
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'size-2 rounded-full',
                engine.available ? 'bg-status-ready' : 'bg-muted-foreground/40'
              )}
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium capitalize text-foreground">
                  {engine.engine}
                </span>
                <Badge variant="neutral">{engine.transport}</Badge>
              </div>
              {engine.executablePath && (
                <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                  {engine.executablePath}
                </div>
              )}
            </div>
          </div>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {engine.available
              ? engine.version ?? 'Available'
              : t('workspace.notInstalled', 'Not installed')}
          </span>
        </div>
      ))}
    </SettingsGroup>
  )
}
