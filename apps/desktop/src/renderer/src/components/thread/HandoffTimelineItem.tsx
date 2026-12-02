import type { Agent, HandoffEvent } from '@cowoo/shared'
import { HandoffContent } from './HandoffContent'
import { WorkspaceLink } from '@/components/files/WorkspaceLink'
import { ChevronRight, FileText } from 'lucide-react'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { useWorkspaceStore } from '@/state/workspace-store'

const statusKeys = {
  queued: 'queuedTitle',
  pending_confirm: 'confirmTitle',
  dispatched: 'dispatchedTitle',
  cancelled: 'cancelledTitle'
} as const

export const HandoffTimelineItem = memo(function HandoffTimelineItem({
  projectId,
  handoff,
  agents
}: {
  projectId: string
  handoff: HandoffEvent
  agents: ReadonlyMap<string, Agent>
}) {
  const { t } = useTranslation()
  const reason = useThreadHandoffsStore((s) => s.guardReasonByHandoff[handoff.id])
  const busy = useThreadHandoffsStore((s) => s.busyHandoffId === handoff.id)
  const [visited, setVisited] = useState(false)
  const workspace = { projectId, threadId: handoff.threadId }
  const pending = handoff.status === 'pending_confirm'
  function respond(approve: boolean) {
    const daemon = useWorkspaceStore.getState().daemon
    const store = useThreadHandoffsStore.getState()
    if (daemon) void (approve ? store.approveHandoff : store.cancelHandoff)(daemon, handoff.id)
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) setVisited(true)
      }}
      className="group/handoff my-1 py-1 text-xs text-muted-foreground"
    >
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-sm focus-visible:outline-ring">
        <ChevronRight className="size-3 shrink-0 motion-safe:transition-transform group-open/handoff:rotate-90" />
        <span className={pending ? 'shrink-0 text-status-working' : 'shrink-0'}>
          {t(`handoff.${statusKeys[handoff.status]}`)}
        </span>
        <span className="truncate">
          {agents.get(handoff.fromAgentId)?.name ?? t('agent.genericName')} →{' '}
          {agents.get(handoff.toAgentId)?.name ?? t('agent.genericName')}
        </span>
      </summary>
      {visited && (
        <div className="ml-1.5 mt-2 space-y-2 border-l border-border pl-3 select-text">
          <p className="font-medium text-foreground">{handoff.title}</p>
          <HandoffContent content={handoff.content} refs={handoff.refs} workspace={workspace} />
          {handoff.refs.length > 0 && (
            <ul className="space-y-1 font-mono">
              {handoff.refs.map((ref, i) => (
                <li key={i} className="flex items-baseline gap-1.5 break-all">
                  <FileText aria-hidden className="size-3 shrink-0 self-start mt-0.5" />
                  <WorkspaceLink workspace={workspace} href={ref}>
                    {ref}
                  </WorkspaceLink>
                </li>
              ))}
            </ul>
          )}
          {pending && (
            <>
              {reason && <p>{reason}</p>}
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => respond(true)}>
                  {t('handoff.approve')}
                </Button>
                <Button size="sm" variant="ghost" disabled={busy} onClick={() => respond(false)}>
                  {t('handoff.cancel')}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </details>
  )
})
