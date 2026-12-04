import type { MessageStatus } from '@cowoo/shared'
import { Button } from '@/components/ui/button'
import { daemonFetch } from '@/lib/daemon-client'
import { useWorkspaceStore } from '@/state/workspace-store'
import { Check, Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDuration } from './step-summary-formatter'

function LiveTurnDuration({ startedAt }: { readonly startedAt: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  // Hide the sub-second "0s" while the turn is just starting.
  if (now - startedAt < 1000) return null
  return (
    <span role="timer" className="tabular-nums">
      {formatDuration(now - startedAt)}
    </span>
  )
}

const DOT_DELAYS = ['0ms', '200ms', '400ms'] as const

interface MessageTurnStatusProps {
  readonly threadId: string
  readonly messageId: string
  readonly agentName: string
  readonly status: MessageStatus
  readonly startedAt: number
  readonly completedAt: number | null
}

/** Right-aligned turn state in the agent message header: live timer while working, duration when done. */
export function MessageTurnStatus({
  threadId,
  messageId,
  agentName,
  status,
  startedAt,
  completedAt
}: MessageTurnStatusProps) {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const [stopping, setStopping] = useState(false)
  const [failed, setFailed] = useState(false)
  async function stop() {
    if (!daemon || stopping) return
    setStopping(true)
    setFailed(false)
    try {
      await daemonFetch(daemon, `/api/threads/${threadId}/messages/${messageId}/abort`, {
        method: 'POST'
      })
    } catch {
      setFailed(true)
    } finally {
      setStopping(false)
    }
  }
  if (status === 'streaming') {
    return (
      <span className="ml-auto flex items-center gap-1.5 pl-3 text-xs font-medium text-brand-text">
        {failed && (
          <span role="alert" className="text-destructive">
            {t('workspace.stopTurnFailed')}
          </span>
        )}
        <Button
          variant="ghost"
          size="xs"
          disabled={!daemon || stopping}
          onClick={() => void stop()}
          title={t('workspace.stopTurn', { name: agentName })}
          aria-label={t('workspace.stopTurn', { name: agentName })}
        >
          <Square aria-hidden="true" className="size-2.5 fill-current" />
          {t('workspace.stop', 'Stop')}
        </Button>
        <span aria-hidden="true" className="ml-1.5 flex gap-0.5">
          {DOT_DELAYS.map((delay) => (
            <span
              key={delay}
              style={{ animationDelay: delay }}
              className="size-1 rounded-full bg-current motion-safe:animate-pulse"
            />
          ))}
        </span>
        <LiveTurnDuration startedAt={startedAt} />
      </span>
    )
  }
  if (completedAt === null || completedAt - startedAt < 1000) return null
  const duration = formatDuration(completedAt - startedAt)
  return (
    <span
      title={t('trace.workDuration', { duration })}
      className="ml-auto flex items-center gap-1 pl-3 text-xs font-medium tabular-nums text-muted-foreground"
    >
      {status === 'done' && <Check aria-hidden="true" className="size-3.5 text-status-ready" />}
      <span className={status === 'done' ? 'text-status-ready' : undefined}>{duration}</span>
    </span>
  )
}
