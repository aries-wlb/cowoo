import type { Automation, EngineKind } from '@cowoo/shared'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EngineLabel } from '@/components/agents/EngineLabel'
import { ModelSelect } from '@/components/agents/ModelSelect'
import { modelReasoningControl } from '@/components/agents/model-reasoning'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useAutomationsStore } from '@/state/automations-store'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import {
  DEFAULT_MODEL,
  NO_PROJECT,
  initialAutomationForm,
  type AutomationFormState
} from './automation-form-state'
import { AutomationScheduleField } from './AutomationScheduleField'

interface AutomationEditorDialogProps {
  readonly open: boolean
  readonly editing: Automation | null
  readonly onClose: () => void
}

export function AutomationEditorDialog({ open, editing, onClose }: AutomationEditorDialogProps) {
  const { t } = useTranslation()
  const projects = useWorkspaceStore((s) => s.projects)
  const activeProjectId = useWorkspaceStore((s) => s.activeProjectId)
  const engines = useEngineSettingsStore((s) => s.engines)
  const settings = useEngineSettingsStore((s) => s.engineSettings)
  const enabledEngines = useMemo(
    () => engines.filter((probe) => probe.available && settings[probe.engine]?.enabled),
    [engines, settings]
  )
  const modelCatalogs = useEngineSettingsStore((s) => s.modelCatalogs)
  const createAutomation = useAutomationsStore((s) => s.createAutomation)
  const updateAutomation = useAutomationsStore((s) => s.updateAutomation)

  const [form, setForm] = useState<AutomationFormState>(() =>
    initialAutomationForm(editing, activeProjectId)
  )
  const patchForm = useCallback(
    (patch: Partial<AutomationFormState>) => setForm((prev) => ({ ...prev, ...patch })),
    []
  )

  useEffect(() => {
    if (open) setForm(initialAutomationForm(editing, activeProjectId))
  }, [open, editing, activeProjectId])

  const engine = form.chosenEngine
    ? enabledEngines.find((probe) => probe.engine === form.chosenEngine)?.engine
    : enabledEngines[0]?.engine
  const catalog = engine ? modelCatalogs[engine] : undefined
  const effectiveCatalog = useMemo(
    () =>
      catalog && engine
        ? { ...catalog, defaultModel: settings[engine]?.defaultModel ?? catalog.defaultModel }
        : catalog,
    [catalog, engine, settings]
  )

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!engine) return
    patchForm({ saving: true, error: '' })
    try {
      const payload = {
        name: form.name.trim(),
        prompt: form.prompt.trim(),
        projectId: form.projectId === NO_PROJECT ? null : form.projectId,
        engine,
        model: form.model === DEFAULT_MODEL ? null : form.model,
        reasoning: form.reasoning,
        schedule: String(new FormData(e.currentTarget).get('schedule') ?? '').trim()
      }
      if (editing) await updateAutomation(editing.id, payload)
      else await createAutomation(payload)
      onClose()
    } catch (err) {
      patchForm({ saving: false, error: err instanceof Error ? err.message : String(err) })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? t('automations.editTitle', 'Edit Automation')
              : t('automations.createTitle', 'New Automation')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <FormField label={t('automations.nameLabel', 'Task Name')}>
            <Input
              required
              value={form.name}
              onChange={(e) => patchForm({ name: e.target.value })}
              placeholder={t('automations.namePlaceholder', 'Daily PR & test summary')}
            />
          </FormField>

          <FormField label={t('automations.promptLabel', 'Instructions')}>
            <textarea
              required
              rows={4}
              value={form.prompt}
              onChange={(e) => patchForm({ prompt: e.target.value })}
              placeholder={t(
                'automations.promptPlaceholder',
                'Describe what the agent should check or execute on each run...'
              )}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label={t('automations.engineLabel', 'Engine')}>
              <Select
                value={engine ?? ''}
                disabled={!enabledEngines.length}
                onValueChange={(val) =>
                  patchForm({
                    chosenEngine: val as EngineKind,
                    model: DEFAULT_MODEL,
                    reasoning: null
                  })
                }
              >
                <SelectTrigger className="w-full min-w-0 [&>span:first-child]:flex [&>span:first-child]:min-w-0 [&>span:first-child]:items-center">
                  <SelectValue
                    placeholder={
                      enabledEngines.length
                        ? t('automations.chooseEngine')
                        : t('agent.noEnabledEngine')
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {enabledEngines.map(({ engine: kind }) => (
                    <SelectItem key={kind} value={kind}>
                      <EngineLabel engine={kind} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label={t('automations.modelLabel', 'Model')}>
              <ModelSelect
                value={engine && form.model !== DEFAULT_MODEL ? form.model : null}
                catalog={effectiveCatalog}
                reasoning={modelReasoningControl(
                  engine,
                  form.model === DEFAULT_MODEL ? null : form.model,
                  effectiveCatalog,
                  form.reasoning,
                  [engine ? settings[engine]?.defaultReasoning : undefined],
                  (nextReasoning) => patchForm({ reasoning: nextReasoning })
                )}
                disabled={!engine}
                onChange={(value) =>
                  patchForm({
                    ...(engine ? { chosenEngine: engine } : {}),
                    model: value ?? DEFAULT_MODEL,
                    reasoning: null
                  })
                }
              />
            </FormField>
          </div>

          <FormField label={t('automations.projectLabel', 'Workspace Project')}>
            <Select value={form.projectId} onValueChange={(id) => patchForm({ projectId: id })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_PROJECT}>
                  {t('automations.noProject', 'No project (Cowoo home)')}
                </SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <AutomationScheduleField
            key={editing?.id ?? 'new'}
            initialValue={editing?.schedule ?? '0 9 * * *'}
          />

          {form.error && <p className="text-xs text-destructive">{form.error}</p>}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              type="submit"
              disabled={form.saving || !engine || !form.name.trim() || !form.prompt.trim()}
            >
              {editing ? t('common.save', 'Save') : t('automations.createButton', 'Create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
