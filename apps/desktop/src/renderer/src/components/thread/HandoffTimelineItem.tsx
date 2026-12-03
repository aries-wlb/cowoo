import type { Agent, HandoffEvent } from '@cowoo/shared'
import { HandoffContent } from './HandoffContent'
import { WorkspaceLink } from '@/components/files/WorkspaceLink'
import { ArrowRight, ArrowRightLeft, ChevronRight, FileText } from 'lucide-react'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { useWorkspaceStore } from '@/state/workspace-store'

const statusKeys = {
  queued: 'queuedTitle',
  pending_confirm: 'confirmTitle',
  dispatched: 'dispatchedTitle',
  cancelled: 'cancelledTitle'
} as const

const statusTones: Record<HandoffEvent['status'], string> = {
  queued: 'text-muted-foreground',
  pending_confirm: 'text-status-attention',
  dispatched: 'text-brand-text',
  cancelled: 'text-muted-foreground/70'
}

function AgentName({ agent }: { readonly agent: Agent | undefined }) {
  const { t } = useTranslation()
  return (
    <span className="flex min-w-0 shrink-0 items-center gap-1 font-medium text-foreground">
      {agent && <AgentAvatar agent={agent} className="size-4 text-[9px]" />}
      <span className="truncate">{agent?.name ?? t('agent.genericName')}</span>
    </span>
  )
}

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
      className={cn(
        'group/handoff mt-3 mb-6 w-fit max-w-full rounded-xl bg-muted/45 text-xs text-muted-foreground transition-colors open:w-full hover:bg-muted/70',
        pending && 'bg-status-attention/6 hover:bg-status-attention/10'
      )}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl py-1.5 pr-2.5 pl-2.5 focus-visible:outline-ring">
        <ArrowRightLeft
          aria-hidden
          className={cn('size-3.5 shrink-0', statusTones[handoff.status])}
        />
        <span className={cn('shrink-0', pending && 'font-medium text-status-attention')}>
          {t(`handoff.${statusKeys[handoff.status]}`)}
        </span>
        <AgentName agent={agents.get(handoff.fromAgentId)} />
        <ArrowRight aria-hidden className="size-3 shrink-0 text-muted-foreground/70" />
        <AgentName agent={agents.get(handoff.toAgentId)} />
        {handoff.title && (
          <span className="min-w-0 truncate text-muted-foreground/80 group-open/handoff:hidden">
            · {handoff.title}
          </span>
        )}
        <ChevronRight className="ml-auto size-3 shrink-0 text-muted-foreground/70 motion-safe:transition-transform group-open/handoff:rotate-90" />
      </summary>
      {visited && (
        <div className="space-y-2 px-3.5 pt-1 pb-3 select-text">
          <p className="text-[13px] font-semibold text-foreground">{handoff.title}</p>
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
