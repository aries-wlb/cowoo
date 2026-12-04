import type { ExternalSessionAccessPolicy, ExternalSessionGroupKey } from '@cowoo/shared'
import { LoaderCircle, RefreshCw } from 'lucide-react'
import { RadioGroup } from 'radix-ui'
import { useEffect, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { EngineIcon } from '@/components/agents/EngineLabel'
import { sessionGroupLabel } from '@/components/thread/SessionSourceIcon'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/class-names'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SettingsGroup, SettingsSection } from './SettingsGroup'

export function ExternalSessionsSettingsSection() {
  const { t } = useTranslation()
  const policyId = useId()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const response = useExternalSessionsStore((s) => s.settingsResponse)
  const scanStatus = useExternalSessionsStore((s) => s.settingsScanStatus)
  const pendingAccessPolicy = useExternalSessionsStore((s) => s.pendingAccessPolicy)
  const saveFailed = useExternalSessionsStore((s) => s.settingsSaveFailed)
  const loadSettings = useExternalSessionsStore((s) => s.loadSettings)
  const updateSettings = useExternalSessionsStore((s) => s.updateSettings)

  useEffect(() => {
    if (daemon) {
      void loadSettings(daemon)
    }
  }, [daemon, loadSettings])

  const sources = response?.sources
  const hasSourceRows = Boolean(sources?.length)
  const scanning =
    Boolean(daemon) && (scanStatus === 'scanning' || (!response && scanStatus === 'idle'))
  const sourcesUnavailable = !daemon || scanStatus === 'failed'
  const sourceStatus = scanning
    ? t('settings.externalSourcesScanning', 'Scanning local sources…')
    : sourcesUnavailable
      ? t('settings.externalSourcesLoadFailed', 'Could not load local sources.')
      : sources?.some((source) => source.available)
        ? null
        : t('settings.externalSourcesEmpty', 'No local sources detected.')
  const sourceStatusMessage = sourceStatus && (
    <p
      role="status"
      className={cn(
        'flex items-center gap-2 text-xs',
        !hasSourceRows && (scanning && !response ? 'min-h-48 justify-center' : 'min-h-11 py-2.5'),
        sourcesUnavailable ? 'text-destructive' : 'text-muted-foreground'
      )}
    >
      {scanning && (
        <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 motion-safe:animate-spin" />
      )}
      {sourceStatus}
    </p>
  )
  const accessPolicy = pendingAccessPolicy ?? response?.settings.accessPolicy ?? 'referenced_only'
  const policyTitle = t('settings.externalAccessPolicyGroup', 'Agent Context Access')
  const policyOptions = [
    {
      id: 'referenced_only',
      title: t('settings.policyReferencedOnly', 'Referenced sessions only'),
      description: t(
        'settings.policyReferencedOnlyDesc',
        'Agents can only read sessions you explicitly @-mention in the active thread.'
      )
    },
    {
      id: 'project_search',
      title: t('settings.policyProjectSearch', 'Project external history'),
      description: t(
        'settings.policyProjectSearchDesc',
        'Allow agents to inspect enabled external sessions matched to the current project.'
      )
    }
  ] satisfies { id: ExternalSessionAccessPolicy; title: string; description: string }[]

  const handleToggleGroup = (group: ExternalSessionGroupKey, enabled: boolean) => {
    if (!daemon) return
    void updateSettings(daemon, { enabledGroups: { [group]: enabled } }).then((saved) => {
      if (!saved) return
      const projectId = useWorkspaceStore.getState().activeProjectId
      if (projectId) {
        void useExternalSessionsStore
          .getState()
          .loadProjectExternalSessions(daemon, projectId, true)
      }
    })
  }

  return (
    <SettingsSection
      title={t('settings.externalSessionsTitle', 'External Sessions')}
      headerAction={
        <Button
          variant="secondary"
          size="sm"
          disabled={!daemon || scanStatus === 'scanning'}
          onClick={() => daemon && void loadSettings(daemon)}
        >
          <RefreshCw aria-hidden="true" className="size-3.5" />
          {t('settings.refreshSources', 'Rescan')}
        </Button>
      }
    >
      <SettingsGroup
        title={t('settings.externalSourcesGroup', 'Local Sources')}
        status={hasSourceRows && sourceStatusMessage}
      >
        {!hasSourceRows && sourceStatusMessage}
        {sources?.map((source) => {
          const label = sessionGroupLabel(source.group)
          const path = source.paths[0]
          return (
            <div key={source.group} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <EngineIcon engine={source.group} className="size-6" />
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span
                      className={cn(
                        'text-sm font-semibold',
                        source.available ? 'text-foreground' : 'text-muted-foreground'
                      )}
                    >
                      {label}
                    </span>
                    {source.available ? (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-status-ready"
                        />
                        {t('settings.externalSourceCount', '{{count}} sessions', {
                          count: source.sessionCount
                        })}
                      </span>
                    ) : (
                      <Badge variant="outline">
                        {t('settings.externalSourceUnavailable', 'Not detected')}
                      </Badge>
                    )}
                  </div>
                  {path && (
                    <p
                      className="select-text truncate font-mono text-xs text-muted-foreground"
                      title={path}
                    >
                      {path}
                    </p>
                  )}
                </div>
              </div>
              <Switch
                checked={source.enabled}
                disabled={!daemon}
                aria-label={label}
                onCheckedChange={(checked) => handleToggleGroup(source.group, checked)}
              />
            </div>
          )
        })}
      </SettingsGroup>

      <SettingsGroup title={policyTitle}>
        <RadioGroup.Root
          aria-label={policyTitle}
          className="divide-y divide-border/75"
          orientation="vertical"
          disabled={!daemon || !response}
          value={accessPolicy}
          onValueChange={(value) => {
            const option = policyOptions.find((item) => item.id === value)
            if (daemon && option) void updateSettings(daemon, { accessPolicy: option.id })
          }}
        >
          {policyOptions.map(({ id, title, description }) => (
            <RadioGroup.Item
              key={id}
              value={id}
              aria-labelledby={`${policyId}-${id}-label`}
              aria-describedby={`${policyId}-${id}-description`}
              asChild
            >
              <Button
                variant="ghost"
                className="group h-auto w-full items-start justify-start gap-2.5 rounded-none px-0 py-2.5 text-left whitespace-normal hover:bg-transparent focus-visible:ring-inset"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-muted-foreground group-data-[state=checked]:border-primary"
                >
                  <RadioGroup.Indicator className="size-2 rounded-full bg-primary" />
                </span>
                <span className="min-w-0 space-y-1">
                  <span
                    id={`${policyId}-${id}-label`}
                    className="block text-[13.5px] font-medium text-foreground"
                  >
                    {title}
                  </span>
                  <span
                    id={`${policyId}-${id}-description`}
                    className="block text-xs leading-relaxed font-normal text-muted-foreground"
                  >
                    {description}
                  </span>
                </span>
              </Button>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </SettingsGroup>
      {saveFailed && (
        <p role="alert" className="text-xs text-destructive">
          {t('settings.externalSessionsSaveFailed', 'Could not save external session settings.')}
        </p>
      )}
    </SettingsSection>
  )
}
