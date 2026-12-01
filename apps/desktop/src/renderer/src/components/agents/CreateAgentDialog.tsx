import type { EngineKind, EngineProbeStatus } from '@cowoo/shared'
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

interface CreateAgentDialogProps {
  readonly open: boolean
  readonly engines: readonly EngineProbeStatus[]
  onOpenChange(open: boolean): void
  onSubmit(input: { name: string; engine: EngineKind; learnPrompt: string }): Promise<void>
}

export function CreateAgentDialog({
  open,
  engines,
  onOpenChange,
  onSubmit
}: CreateAgentDialogProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [engine, setEngine] = useState<EngineKind>('claude')
  const [learnPrompt, setLearnPrompt] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit({ name: trimmedName, engine, learnPrompt: learnPrompt.trim() })
      setName('')
      setLearnPrompt('')
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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

          <div className="space-y-1">
            <span className="text-xs font-medium text-foreground">
              {t('agent.engineLabel', 'Coding Engine')}
            </span>
            <Select value={engine} onValueChange={(value) => setEngine(value as EngineKind)}>
              <SelectTrigger className="h-8 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {engines.map((probe) => (
                  <SelectItem key={probe.engine} value={probe.engine}>
                    {probe.engine} ({probe.transport})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button disabled={submitting || !name.trim()} onClick={() => void handleSubmit()}>
            {learnPrompt.trim()
              ? t('agent.createAndLearn', 'Create & Run /learn')
              : t('agent.createOnly', 'Create Agent')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
