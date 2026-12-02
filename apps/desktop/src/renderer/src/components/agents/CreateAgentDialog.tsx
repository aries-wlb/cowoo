import type { EngineKind } from '@cowoo/shared'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { triggerAgentLearn } from '@/lib/agent-learn-runner'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { ModelSelect } from './ModelSelect'

function CreateAgentDialogBody({ projectId }: { readonly projectId: string }) {
  const { t } = useTranslation()
  const engines = useEngineSettingsStore((s) => s.engines)
  const engineSettings = useEngineSettingsStore((s) => s.engineSettings)
  const modelCatalogs = useEngineSettingsStore((s) => s.modelCatalogs)
  const createAgent = useWorkspaceStore((s) => s.createAgent)
  const closeCreateAgent = useUiShellStore((s) => s.closeCreateAgent)

  const enabledEngines = engines.filter((probe) => probe.available && engineSettings[probe.engine].enabled)
  const [name, setName] = useState('')
  const [selectedEngine, setEngine] = useState<EngineKind>()
  const engine = enabledEngines.find((probe) => probe.engine === selectedEngine)?.engine ?? enabledEngines[0]?.engine
  const [model, setModel] = useState<string | null>(null)
  const [learnPrompt, setLearnPrompt] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleEngineChange = (nextEngine: EngineKind) => {
    setEngine(nextEngine)
    setModel(null)
  }

  const handleSubmit = async () => {
    const trimmedName = name.trim()
    if (!trimmedName || !engine) {
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const created = await createAgent(projectId, { name: trimmedName, engine, model })
      if (created && learnPrompt.trim()) {
        await triggerAgentLearn(projectId, created, learnPrompt)
      }
      closeCreateAgent()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{t('agent.createTitle', 'Create Project Agent')}</DialogTitle>
        <DialogDescription>
          {t(
            'agent.createDescription',
            'Name a specialist role, choose its engine, and optionally kick off /learn right away.'
          )}
        </DialogDescription>
      </DialogHeader>

      <div className="mt-5 space-y-4">
        <FormField label={t('agent.nameLabel', 'Agent Name')} htmlFor="agent-name">
          <Input
            id="agent-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="FE, BE, QA, Docs..."
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3.5">
          <FormField label={t('agent.engineLabel', 'Coding Engine')}>
            <Select disabled={!engine} value={engine ?? ''} onValueChange={(v) => handleEngineChange(v as EngineKind)}>
              <SelectTrigger className="h-8 w-full">
                <SelectValue placeholder={t('agent.noEnabledEngine')} />
              </SelectTrigger>
              <SelectContent>
                {enabledEngines.map((probe) => (
                  <SelectItem key={probe.engine} value={probe.engine}>
                    {t(`engineNames.${probe.engine}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label={t('agent.modelLabel', 'Model')}>
            <ModelSelect value={model} catalog={engine ? modelCatalogs[engine] : undefined} onChange={setModel} />
          </FormField>
        </div>

        <FormField
          label={t('agent.learnLabel', 'Initial /learn Direction (Optional)')}
          htmlFor="agent-learn"
        >
          <textarea
            id="agent-learn"
            rows={3}
            value={learnPrompt}
            onChange={(event) => setLearnPrompt(event.target.value)}
            placeholder={t(
              'agent.learnPlaceholder',
              'e.g. Inspect frontend/ to learn the UI components, routing, and API client...'
            )}
            className="w-full rounded-md border border-input bg-muted/45 px-2.5 py-1.5 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </FormField>

        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={closeCreateAgent}>
          {t('common.cancel', 'Cancel')}
        </Button>
        <Button disabled={submitting || !name.trim() || !engine} onClick={() => void handleSubmit()}>
          {learnPrompt.trim()
            ? t('agent.createAndLearn', 'Create & Run /learn')
            : t('agent.createOnly', 'Create Agent')}
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

export function CreateAgentDialog() {
  const projectId = useUiShellStore((s) => s.createAgentProjectId)
  const closeCreateAgent = useUiShellStore((s) => s.closeCreateAgent)

  if (!projectId) {
    return null
  }

  return (
    <Dialog open onOpenChange={(open) => !open && closeCreateAgent()}>
      <CreateAgentDialogBody projectId={projectId} />
    </Dialog>
  )
}
