import type { EngineProbeStatus } from '@cowoo/shared'
import { useTranslation } from 'react-i18next'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { SectionLabel } from '@/components/ui/section-label'
import { cn } from '@/lib/class-names'

interface EngineProbeCardProps {
  readonly engines: readonly EngineProbeStatus[]
}

export function EngineProbeCard({ engines }: EngineProbeCardProps) {
  const { t } = useTranslation()

  return (
    <Card>
      <CardHeader>
        <SectionLabel>{t('workspace.localEngines', 'Local Engine Probes')}</SectionLabel>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-2.5">
          {engines.map((probe) => (
            <div
              key={probe.engine}
              className="rounded-lg border border-border bg-background px-3 py-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  {t(`engineNames.${probe.engine}`)}
                </span>
                <span
                  className={cn(
                    'size-2 rounded-full',
                    probe.available ? 'bg-status-ready' : 'bg-muted-foreground/40'
                  )}
                />
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                {probe.available
                  ? (probe.version ?? t('workspace.installed'))
                  : t('workspace.notInstalled', 'Not installed')}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
