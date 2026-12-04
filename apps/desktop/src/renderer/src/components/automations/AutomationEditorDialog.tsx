import type { Automation } from '@cowoo/shared'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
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
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'
import { initialAutomationForm, type AutomationFormState } from './automation-form-state'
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

  const agents = useWorkspaceStore((s) => s.agentsByProject[form.projectId] ?? EMPTY_AGENTS)
  const loadProjectChildren = useWorkspaceStore((s) => s.loadProjectChildren)
  const hasTarget =
    projects.some((project) => project.id === form.projectId) &&
    agents.some((agent) => agent.id === form.agentId)

  useEffect(() => {
    if (open && form.projectId) {
      void loadProjectChildren(form.projectId).catch((error: unknown) => {
        patchForm({ error: error instanceof Error ? error.message : String(error) })
      })
    }
  }, [open, form.projectId, loadProjectChildren, patchForm])

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!hasTarget) return
    patchForm({ saving: true, error: '' })
    try {
      const payload = {
        name: form.name.trim(),
        prompt: form.prompt.trim(),
        projectId: form.projectId,
        agentId: form.agentId,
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
      <DialogContent className="max-w-lg" onInteractOutside={(event) => event.preventDefault()}>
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
            <FormField label={t('automations.projectLabel', 'Workspace Project')}>
              <Select
                value={form.projectId}
                onValueChange={(projectId) => patchForm({ projectId, agentId: '', error: '' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('automations.chooseProject', 'Select a project')} />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label={t('automations.agentLabel', 'Agent')}>
              <Select
                value={hasTarget ? form.agentId : ''}
                disabled={!agents.length}
                onValueChange={(agentId) => patchForm({ agentId })}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('automations.chooseAgent', 'Select an agent')} />
                </SelectTrigger>
                <SelectContent>
                  {agents.map((agent) => (
                    <SelectItem key={agent.id} value={agent.id} textValue={agent.name}>
                      <span className="flex min-w-0 items-center gap-2">
                        <AgentAvatar
                          agent={agent}
                          size="sm"
                          className="size-5 shrink-0 text-[10px]"
                        />
                        <span className="truncate">{agent.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </div>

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
              disabled={form.saving || !hasTarget || !form.name.trim() || !form.prompt.trim()}
            >
              {editing ? t('common.save', 'Save') : t('automations.createButton', 'Create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
