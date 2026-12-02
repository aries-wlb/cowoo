import type { Agent, HandoffEvent } from '@cowoo/shared'
import { AlertTriangle, ArrowRight, Check, Clock, X } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EMPTY_HANDOFFS, useThreadHandoffsStore } from '@/state/thread-handoffs-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'

interface HandoffBannerDockProps {
  readonly projectId: string
  readonly threadId: string
}

function HandoffConfirmCard({
  handoff,
  fromAgent,
  toAgent,
  guardReason,
  busy,
  onApprove,
  onCancel
}: {
  readonly handoff: HandoffEvent
  readonly fromAgent?: Agent
  readonly toAgent?: Agent
  readonly guardReason?: string
  readonly busy: boolean
  onApprove(): void
  onCancel(): void
}) {
  const { t } = useTranslation()
  const isConfirm = handoff.status === 'pending_confirm'

  return (
    <div className="rounded-xl border border-status-working/45 bg-card px-4 py-3 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {isConfirm ? (
              <AlertTriangle className="size-3.5 shrink-0 text-status-working" />
            ) : (
              <Clock className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span className="font-semibold text-foreground">
              {isConfirm
                ? t('handoff.confirmTitle', 'Handoff paused for confirmation')
                : t('handoff.queuedTitle', 'Queued async handoff')}
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              {fromAgent && <AgentAvatar agent={fromAgent} size="sm" className="size-4 text-[9px]" />}
              <span>{fromAgent?.name ?? 'Agent'}</span>
              <ArrowRight className="size-3" />
              {toAgent && <AgentAvatar agent={toAgent} size="sm" className="size-4 text-[9px]" />}
              <span className="font-medium text-foreground">{toAgent?.name ?? 'Agent'}</span>
            </span>
          </div>

          <div className="text-[13px] font-medium text-foreground">{handoff.title}</div>
          <p className="line-clamp-2 select-text text-xs leading-relaxed text-muted-foreground">
            {handoff.content}
          </p>

          {handoff.refs.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {handoff.refs.map((ref) => (
                <Badge key={ref} variant="neutral" className="font-mono text-[10.5px]">
                  {ref}
                </Badge>
              ))}
            </div>
          )}

          {guardReason && (
            <p className="text-[11.5px] font-medium text-status-working">{guardReason}</p>
          )}
        </div>

        {isConfirm && (
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
            <Button variant="ghost" size="sm" disabled={busy} onClick={onCancel}>
              <X className="size-3.5" />
              {t('handoff.cancel', 'Cancel')}
            </Button>
            <Button variant="default" size="sm" disabled={busy} onClick={onApprove}>
              <Check className="size-3.5" />
              {t('handoff.approve', 'Approve & Dispatch')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

export const HandoffBannerDock = memo(function HandoffBannerDock({
  projectId,
  threadId
}: HandoffBannerDockProps) {
  const handoffs = useThreadHandoffsStore(
    (s) => s.handoffsByThread[threadId] ?? EMPTY_HANDOFFS
  )
  const guardReasonByHandoff = useThreadHandoffsStore((s) => s.guardReasonByHandoff)
  const busyHandoffId = useThreadHandoffsStore((s) => s.busyHandoffId)
  const approveHandoff = useThreadHandoffsStore((s) => s.approveHandoff)
  const cancelHandoff = useThreadHandoffsStore((s) => s.cancelHandoff)
  const agents = useWorkspaceStore((s) => s.agentsByProject[projectId] ?? EMPTY_AGENTS)

  const agentsById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents])
  const activeHandoffs = useMemo(
    () => handoffs.filter((h) => h.status === 'pending_confirm' || h.status === 'queued'),
    [handoffs]
  )

  if (activeHandoffs.length === 0) {
    return null
  }

  return (
    <div className="shrink-0 px-6 pt-1">
      <div className="mx-auto max-w-3xl space-y-2">
        {activeHandoffs.map((handoff) => (
          <HandoffConfirmCard
            key={handoff.id}
            handoff={handoff}
            fromAgent={agentsById.get(handoff.fromAgentId)}
            toAgent={agentsById.get(handoff.toAgentId)}
            guardReason={guardReasonByHandoff[handoff.id]}
            busy={busyHandoffId === handoff.id}
            onApprove={() => {
              const daemon = useWorkspaceStore.getState().daemon
              if (daemon) void approveHandoff(daemon, handoff.id)
            }}
            onCancel={() => {
              const daemon = useWorkspaceStore.getState().daemon
              if (daemon) void cancelHandoff(daemon, handoff.id)
            }}
          />
        ))}
      </div>
    </div>
  )
})
