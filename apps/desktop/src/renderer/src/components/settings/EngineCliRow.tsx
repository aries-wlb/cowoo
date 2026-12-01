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
import { ENGINE_CLI_METADATA, formatEnvLines, parseEnvLines } from './engine-cli-metadata'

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
  const meta = ENGINE_CLI_METADATA[probe.engine]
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
    <div className={cn('py-2', !probe.available && !settings.enabled && 'opacity-70')}>
      <div
        role="button"
        tabIndex={0}
        onClick={(event) => {
          const target = event.target as HTMLElement
          if (!target.closest('button, input, textarea, [role="switch"]')) {
            setExpanded((open) => !open)
          }
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setExpanded((open) => !open)
          }
        }}
        className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-1 transition hover:bg-accent/70"
      >
        <div className="flex min-w-0 items-center gap-3">
          {expanded ? (
            <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          )}

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{meta.label}</span>
              <Badge variant="neutral">{probe.transport}</Badge>
              {probe.available ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="size-1.5 rounded-full bg-status-ready" />
                  <span className="font-mono">{probe.version ?? 'Installed'}</span>
                </span>
              ) : (
                <Badge variant="outline">{t('workspace.notInstalled', 'Not installed')}</Badge>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {probe.executablePath ?? meta.summary}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <Switch
            checked={settings.enabled}
            aria-label={t('settings.toggleEngine', 'Enable {{name}}', { name: meta.label })}
            onCheckedChange={(checked) => void onUpdate({ enabled: checked })}
          />
        </div>
      </div>

      {expanded && (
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
                placeholder={probe.executablePath ?? meta.defaultCommand}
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

          <div className="flex items-center justify-between gap-4 rounded-lg border border-border/70 bg-card px-3.5 py-2.5">
            <div className="space-y-0.5">
              <div className="text-[13px] font-medium text-foreground">
                {t('settings.cliAutoApprove', 'Auto-approve workspace tools')}
              </div>
              <p className="text-xs text-muted-foreground">
                {t(
                  'settings.cliAutoApproveDesc',
                  'Allow file reads, edits, and project commands without pausing for prompts.'
                )}
              </p>
            </div>
            <Switch
              checked={settings.autoApprove}
              onCheckedChange={(checked) => void onUpdate({ autoApprove: checked })}
            />
          </div>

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
              className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
