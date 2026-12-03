import { engineDisplayName } from '@cowoo/shared'
import { agentPermissionModes, enginePreset } from '@cowoo/shared'
import type {
  EngineCliSettings,
  EngineModelCatalog,
  EngineProbeStatus,
  UpdateEngineCliSettingsInput
} from '@cowoo/shared'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { memo, useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ModelSelect } from '@/components/agents/ModelSelect'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/class-names'
import { formatEnvLines, parseEnvLines } from './engine-cli-metadata'

interface EngineCliRowProps {
  readonly probe: EngineProbeStatus
  readonly settings: EngineCliSettings
  readonly catalog?: EngineModelCatalog
  onUpdate(patch: UpdateEngineCliSettingsInput): Promise<void>
}

export const EngineCliRow = memo(function EngineCliRow({
  probe,
  settings,
  catalog,
  onUpdate
}: EngineCliRowProps) {
  const { t } = useTranslation()
  const baseId = useId()
  const preset = enginePreset(probe.engine)
  const label = probe.engine.startsWith('custom:')
    ? engineDisplayName(probe.engine)
    : t(`engineNames.${probe.engine}`)
  const expandable =
    probe.available || probe.engine.startsWith('custom:') || probe.engine === 'acp_custom'
  const [expanded, setExpanded] = useState(false)
  const [executableOverride, setExecutableOverride] = useState(settings.executableOverride)
  const [extraArgs, setExtraArgs] = useState(settings.extraArgs)
  const [envDraft, setEnvDraft] = useState(() => formatEnvLines(settings.env))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setExecutableOverride(settings.executableOverride)
    setExtraArgs(settings.extraArgs)
    setEnvDraft(formatEnvLines(settings.env))
  }, [settings.executableOverride, settings.extraArgs, settings.env])

  const dirty =
    executableOverride.trim() !== settings.executableOverride ||
    extraArgs.trim() !== settings.extraArgs ||
    envDraft.trim() !== formatEnvLines(settings.env).trim()

  const handleSaveFields = async () => {
    setSaving(true)
    try {
      await onUpdate({
        executableOverride: executableOverride.trim(),
        extraArgs: extraArgs.trim(),
        env: parseEnvLines(envDraft)
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={cn('py-2', !probe.available && 'opacity-70')}>
      <div
        role={expandable ? 'button' : undefined}
        tabIndex={expandable ? 0 : undefined}
        aria-expanded={expandable ? expanded : undefined}
        onClick={(event) => {
          const target = event.target as HTMLElement
          if (!window.getSelection()?.isCollapsed) return
          if (expandable && !target.closest('button, input, textarea, [role="switch"]')) {
            setExpanded((open) => !open)
          }
        }}
        onKeyDown={(event) => {
          if (
            expandable &&
            event.target === event.currentTarget &&
            (event.key === 'Enter' || event.key === ' ')
          ) {
            event.preventDefault()
            setExpanded((open) => !open)
          }
        }}
        className={cn(
          '-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-1',
          expandable && 'transition hover:bg-accent/70'
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          {expandable &&
            (expanded ? (
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            ))}

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{label}</span>
              {probe.available ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-status-ready" />
                  <span className="font-mono">{probe.version ?? t('workspace.installed')}</span>
                </span>
              ) : (
                <Badge variant="outline">{t('workspace.notInstalled', 'Not installed')}</Badge>
              )}
            </div>
            {probe.executablePath && (
              <p className="select-text truncate text-xs text-muted-foreground">
                {probe.executablePath}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Switch
            disabled={!probe.available}
            checked={probe.available && settings.enabled}
            aria-label={t('settings.toggleEngine', 'Enable {{name}}', { name: label })}
            onCheckedChange={(checked) => void onUpdate({ enabled: checked })}
          />
        </div>
      </div>

      {expandable && expanded && (
        <div className="mt-2.5 -mx-4 space-y-3 border-t border-border/70 bg-muted/30 px-4 py-3">
          <div className="grid grid-cols-2 gap-4">
            <FormField
              label={t('settings.cliExecutable', 'Executable Override')}
              htmlFor={`${baseId}-exec`}
            >
              <Input
                id={`${baseId}-exec`}
                value={executableOverride}
                onChange={(event) => setExecutableOverride(event.target.value)}
                placeholder={probe.executablePath ?? preset.command ?? 'custom-acp'}
                className="font-mono text-xs"
              />
            </FormField>

            <FormField label={t('settings.cliDefaultModel', 'Default Model')}>
              <ModelSelect
                value={settings.defaultModel}
                catalog={catalog}
                onChange={(model) => void onUpdate({ defaultModel: model })}
                triggerClassName="h-8 text-xs"
              />
            </FormField>
          </div>

          <FormField
            label={t('settings.cliExtraArgs', 'Extra Launch Arguments')}
            htmlFor={`${baseId}-args`}
          >
            <Input
              id={`${baseId}-args`}
              value={extraArgs}
              onChange={(event) => setExtraArgs(event.target.value)}
              placeholder="--verbose"
              className="font-mono text-xs"
            />
          </FormField>

          {agentPermissionModes(probe.engine).includes('auto') && (
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border/70 bg-card px-3.5 py-2.5">
              <div className="space-y-0.5">
                <div className="text-[13px] font-medium text-foreground">
                  {t('settings.cliAutoApprove', 'Use Auto mode by default')}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t(
                    'settings.cliAutoApproveDesc',
                    'Let the engine review requests unless the agent has its own permission mode.'
                  )}
                </p>
              </div>
              <Switch
                checked={settings.autoApprove}
                onCheckedChange={(checked) => void onUpdate({ autoApprove: checked })}
              />
            </div>
          )}

          <FormField
            label={t('settings.cliEnvVars', 'Environment Variables (KEY=VALUE per line)')}
            htmlFor={`${baseId}-env`}
          >
            <textarea
              id={`${baseId}-env`}
              rows={2}
              value={envDraft}
              onChange={(event) => setEnvDraft(event.target.value)}
              placeholder="HTTP_PROXY=http://127.0.0.1:7890"
              className="w-full rounded-md border border-input bg-muted/45 px-2.5 py-1.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </FormField>

          {dirty && (
            <div className="flex justify-end">
              <Button size="sm" disabled={saving} onClick={() => void handleSaveFields()}>
                {t('common.save', 'Save')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
})
