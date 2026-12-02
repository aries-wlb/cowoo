import type {
  Agent,
  ApprovalOption,
  InteractionResponseInput,
  PendingApprovalInteraction
} from '@cowoo/shared'
import { Check, ChevronDown, ChevronRight, ShieldAlert, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface ApprovalInteractionCardProps {
  readonly interaction: PendingApprovalInteraction
  readonly agent?: Agent
  readonly busy: boolean
  onRespond(response: InteractionResponseInput): void
}

function formatDetailPreview(detail: unknown): string | null {
  if (detail === undefined || detail === null) return null
  if (typeof detail === 'string') return detail
  try {
    const serialized = JSON.stringify(detail, null, 2)
    return serialized.length > 1200 ? `${serialized.slice(0, 1200)}\n...` : serialized
  } catch {
    return null
  }
}

export function ApprovalInteractionCard({
  interaction,
  agent,
  busy,
  onRespond
}: ApprovalInteractionCardProps) {
  const { t } = useTranslation()
  const [showDetail, setShowDetail] = useState(false)
  const detailText = formatDetailPreview(interaction.detail)

  const optionLabel = (opt: ApprovalOption): string => {
    if (opt.id === 'allow_once') return t('interaction.allowOnce', 'Allow once')
    if (opt.id === 'allow_session') return t('interaction.allowSession', 'Allow for session')
    if (opt.id === 'deny') return t('interaction.deny', 'Deny')
    return opt.label
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <ShieldAlert className="size-3.5 shrink-0 text-status-working" />
            <span className="font-semibold text-foreground">
              {t('interaction.approvalTitle', 'Permission requested')}
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              {agent && <AgentAvatar agent={agent} size="sm" className="size-4 text-[9px]" />}
              <span className="font-medium text-foreground">
                @{agent?.name ?? t('agent.genericName', 'Agent')}
              </span>
            </span>
            <Badge variant="neutral" className="font-mono text-[10.5px]">
              {interaction.action}
            </Badge>
          </div>
          <div className="break-words text-[13px] font-medium text-foreground">
            {interaction.title}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {interaction.options.map((opt) => (
            <Button
              key={opt.id}
              size="sm"
              variant={
                opt.kind === 'allow_once'
                  ? 'default'
                  : opt.kind === 'allow_session'
                    ? 'outline'
                    : 'ghost'
              }
              disabled={busy}
              onClick={() =>
                onRespond({
                  kind: 'approval',
                  decision: opt.kind,
                  optionId: opt.id
                })
              }
              className={
                opt.kind === 'deny' ? 'text-muted-foreground hover:text-destructive' : undefined
              }
            >
              {opt.kind === 'deny' ? <X className="size-3.5" /> : <Check className="size-3.5" />}
              {optionLabel(opt)}
            </Button>
          ))}
        </div>
      </div>

      {detailText && (
        <div>
          <button
            type="button"
            onClick={() => setShowDetail((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground transition hover:text-foreground"
          >
            {showDetail ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
            <span>
              {showDetail
                ? t('interaction.hideDetails', 'Hide details')
                : t('interaction.showDetails', 'Show details')}
            </span>
          </button>
          {showDetail && (
            <pre className="mt-1.5 max-h-40 overflow-auto rounded-lg border border-border bg-secondary/40 p-2.5 font-mono text-[11px] leading-relaxed text-foreground">
              {detailText}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
