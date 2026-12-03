import type { Automation, EngineKind, TurnReasoning } from '@cowoo/shared'
import { useEffect, useState } from 'react'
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
import { AutomationScheduleField } from './AutomationScheduleField'

const NO_PROJECT = '__none__'
const DEFAULT_MODEL = '__default__'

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
  const enabledEngines = engines.filter(
    (probe) => probe.available && settings[probe.engine]?.enabled
  )
  const modelCatalogs = useEngineSettingsStore((s) => s.modelCatalogs)
  const createAutomation = useAutomationsStore((s) => s.createAutomation)
  const updateAutomation = useAutomationsStore((s) => s.updateAutomation)

  const [name, setName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [projectId, setProjectId] = useState<string>(NO_PROJECT)
  const [chosenEngine, setEngine] = useState<EngineKind | null>(null)
  const [model, setModel] = useState<string>(DEFAULT_MODEL)
  const [reasoning, setReasoning] = useState<TurnReasoning | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setName(editing?.name ?? '')
    setPrompt(editing?.prompt ?? '')
    setProjectId(editing ? (editing.projectId ?? NO_PROJECT) : (activeProjectId ?? NO_PROJECT))
    setEngine(editing?.engine ?? null)
    setModel(editing?.model ?? DEFAULT_MODEL)
    setReasoning(editing?.reasoning ?? null)
    setError('')
  }, [open, editing, activeProjectId])

  const engine = chosenEngine
    ? enabledEngines.find((probe) => probe.engine === chosenEngine)?.engine
    : enabledEngines[0]?.engine
  const catalog = engine ? modelCatalogs[engine] : undefined
  const effectiveCatalog =
    catalog && engine
      ? { ...catalog, defaultModel: settings[engine]?.defaultModel ?? catalog.defaultModel }
      : catalog

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!engine) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        name: name.trim(),
        prompt: prompt.trim(),
        projectId: projectId === NO_PROJECT ? null : projectId,
        engine,
        model: model === DEFAULT_MODEL ? null : model,
        reasoning,
        schedule: String(new FormData(e.currentTarget).get('schedule') ?? '').trim()
      }
      if (editing) {
        await updateAutomation(editing.id, payload)
      } else {
        await createAutomation(payload)
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('automations.namePlaceholder', 'Daily PR & test summary')}
            />
          </FormField>

          <FormField label={t('automations.promptLabel', 'Instructions')}>
            <textarea
              required
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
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
                onValueChange={(val) => {
                  setEngine(val as EngineKind)
                  setModel(DEFAULT_MODEL)
                }}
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
                value={engine && model !== DEFAULT_MODEL ? model : null}
                catalog={effectiveCatalog}
                reasoning={modelReasoningControl(
                  engine,
                  model === DEFAULT_MODEL ? null : model,
                  effectiveCatalog,
                  reasoning,
                  [engine ? settings[engine]?.defaultReasoning : undefined],
                  setReasoning
                )}
                disabled={!engine}
                onChange={(value) => {
                  if (engine) setEngine(engine)
                  setModel(value ?? DEFAULT_MODEL)
                  setReasoning(null)
                }}
              />
            </FormField>
          </div>

          <FormField label={t('automations.projectLabel', 'Workspace Project')}>
            <Select value={projectId} onValueChange={setProjectId}>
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

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" disabled={saving || !engine || !name.trim() || !prompt.trim()}>
              {editing ? t('common.save', 'Save') : t('automations.createButton', 'Create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
