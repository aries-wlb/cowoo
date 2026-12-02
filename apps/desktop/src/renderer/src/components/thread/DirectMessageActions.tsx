import type { Agent } from '@cowoo/shared'
import { BookmarkPlus, MessageSquarePlus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function DirectMessageActions({
  projectId,
  agent,
  content
}: {
  projectId: string
  agent: Agent
  content: string
}) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="flex justify-end gap-1">
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        title={t('agent.saveFeedback')}
        aria-label={t('agent.saveFeedback')}
        onClick={() =>
          useUiShellStore
            .getState()
            .inspectAgent({ projectId, agentId: agent.id, excerpt: content })
        }
      >
        <BookmarkPlus className="size-3.5" />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={busy}
        title={t('agent.startTask')}
        aria-label={t('agent.startTask')}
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
    </div>
  )
}
