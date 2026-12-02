import { MessageSquarePlus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'
import { useWorkspaceStore } from '@/state/workspace-store'

export function DirectMessageActions({
  projectId,
  content,
  className
}: {
  className?: string
  projectId: string
  content: string
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const taskLabel = t('agent.startTask')
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
      <div className="pointer-events-none flex gap-1 opacity-0 group-hover/message:pointer-events-auto group-hover/message:opacity-100 group-focus-within/message:pointer-events-auto group-focus-within/message:opacity-100">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon-sm"
              variant="ghost"
              disabled={busy}
              aria-label={taskLabel}
              onClick={async () => {
                setBusy(true)
                try {
                  await useWorkspaceStore.getState().createThread(projectId, undefined, content)
                } catch (e) {
                  setError(String(e))
                } finally {
                  setBusy(false)
                }
              }}
            >
              <MessageSquarePlus className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{taskLabel}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
