import type { ExternalSessionAccessPolicy, ExternalSessionGroupKey } from '@cowoo/shared'
import { RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { SessionSourceIcon, sessionGroupLabel } from '@/components/thread/SessionSourceIcon'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SettingsGroup } from './SettingsGroup'

export function ExternalSessionsSettingsSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const response = useExternalSessionsStore((s) => s.settingsResponse)
  const loading = useExternalSessionsStore((s) => s.settingsLoading)
  const loadSettings = useExternalSessionsStore((s) => s.loadSettings)
  const updateSettings = useExternalSessionsStore((s) => s.updateSettings)

  useEffect(() => {
    if (daemon) {
      void loadSettings(daemon)
    }
  }, [daemon, loadSettings])

  const sources = response?.sources ?? []
  const accessPolicy: ExternalSessionAccessPolicy =
    response?.settings.accessPolicy ?? 'referenced_only'

  const handleToggleGroup = (group: ExternalSessionGroupKey, enabled: boolean) => {
    if (!daemon) return
    void updateSettings(daemon, { enabledGroups: { [group]: enabled } }).then(() => {
      const projectId = useWorkspaceStore.getState().activeProjectId
      if (projectId) {
        void useExternalSessionsStore
          .getState()
          .loadProjectExternalSessions(daemon, projectId, true)
      }
    })
  }

  const handlePolicyChange = (policy: ExternalSessionAccessPolicy) => {
    if (!daemon || policy === accessPolicy) return
    void updateSettings(daemon, { accessPolicy: policy })
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            {t('settings.externalSessionsTitle', 'External Sessions')}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {t(
              'settings.externalSessionsDesc',
              'Read-only live access to local sessions from other coding tools without copying data.'
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!daemon || loading}
          onClick={() => daemon && void loadSettings(daemon)}
        >
          <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t('settings.refreshSources', 'Rescan')}
        </Button>
      </div>

      <SettingsGroup title={t('settings.externalSourcesGroup', 'Local Sources')}>
        {sources.map((source) => (
          <div key={source.group} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground">
                <SessionSourceIcon source={source.group} className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <span>{sessionGroupLabel(source.group)}</span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {source.available
                      ? t('settings.externalSourceCount', '{{count}} sessions', {
                          count: source.sessionCount
                        })
                      : t('settings.externalSourceUnavailable', 'Not detected')}
                  </span>
                </div>
                {source.paths[0] && (
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                    {source.paths[0]}
                  </p>
                )}
              </div>
            </div>
            <Switch
              checked={source.enabled}
              aria-label={sessionGroupLabel(source.group)}
              onCheckedChange={(checked) => handleToggleGroup(source.group, checked)}
            />
          </div>
        ))}
      </SettingsGroup>

      <SettingsGroup title={t('settings.externalAccessPolicyGroup', 'Agent Context Access')}>
        <div className="space-y-2 p-4">
          {(
            [
              {
                id: 'referenced_only',
                title: t('settings.policyReferencedOnly', 'Referenced sessions only'),
                desc: t(
                  'settings.policyReferencedOnlyDesc',
                  'Agents can only read sessions you explicitly @-mention in the active thread.'
                )
              },
              {
                id: 'project_search',
                title: t('settings.policyProjectSearch', 'Project external history'),
                desc: t(
                  'settings.policyProjectSearchDesc',
                  'Allow agents to inspect enabled external sessions matched to the current project.'
                )
              }
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => handlePolicyChange(option.id)}
              className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                accessPolicy === option.id
                  ? 'border-brand-text/40 bg-brand-soft/50'
                  : 'border-border hover:bg-accent/50'
              }`}
            >
              <span
                className={`mt-0.5 size-4 shrink-0 rounded-full border-2 ${
                  accessPolicy === option.id
                    ? 'border-primary bg-primary'
                    : 'border-muted-foreground/40'
                }`}
              />
              <div>
                <div className="text-[13px] font-medium text-foreground">{option.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{option.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </SettingsGroup>
    </div>
  )
}
