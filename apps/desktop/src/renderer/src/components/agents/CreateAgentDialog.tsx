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

  const enabledEngines = engines.filter((probe) => engineSettings[probe.engine]?.enabled !== false)
  const [name, setName] = useState('')
  const [engine, setEngine] = useState<EngineKind>(enabledEngines[0]?.engine ?? 'claude')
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
    if (!trimmedName) {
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

      <div className="mt-4 space-y-3.5">
        <div className="space-y-1">
          <label htmlFor="agent-name" className="text-xs font-medium text-foreground">
            {t('agent.nameLabel', 'Agent Name')}
          </label>
          <Input
            id="agent-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="FE, BE, QA, Docs..."
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <span className="text-xs font-medium text-foreground">
              {t('agent.engineLabel', 'Coding Engine')}
            </span>
            <Select value={engine} onValueChange={(v) => handleEngineChange(v as EngineKind)}>
              <SelectTrigger className="h-8 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(enabledEngines.length > 0 ? enabledEngines : engines).map((probe) => (
                  <SelectItem key={probe.engine} value={probe.engine}>
                    {probe.engine}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <span className="text-xs font-medium text-foreground">
              {t('agent.modelLabel', 'Model')}
            </span>
            <ModelSelect value={model} catalog={modelCatalogs[engine]} onChange={setModel} />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="agent-learn" className="text-xs font-medium text-foreground">
            {t('agent.learnLabel', 'Initial /learn Direction (Optional)')}
          </label>
          <textarea
            id="agent-learn"
            rows={3}
            value={learnPrompt}
            onChange={(event) => setLearnPrompt(event.target.value)}
            placeholder={t(
              'agent.learnPlaceholder',
              'e.g. Inspect frontend/ to learn the UI components, routing, and API client...'
            )}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={closeCreateAgent}>
          {t('common.cancel', 'Cancel')}
        </Button>
        <Button disabled={submitting || !name.trim()} onClick={() => void handleSubmit()}>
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
