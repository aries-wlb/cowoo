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

function approvalOptionRank(kind: ApprovalOption['kind']): number {
  return kind === 'deny' ? 0 : kind === 'allow_session' ? 1 : 2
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

  const action = interaction.action.trim()
  const title = interaction.title.trim()
  const showActionBadge = Boolean(action && action !== title)
  const orderedOptions = interaction.options.toSorted(
    (a, b) => approvalOptionRank(a.kind) - approvalOptionRank(b.kind)
  )

  return (
    <div className="space-y-3">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-status-working/15 text-status-working">
            <ShieldAlert className="size-3.5" />
          </span>
          <span className="font-semibold text-foreground">
            {t('interaction.approvalTitle', 'Permission requested')}
          </span>
          <span className="text-muted-foreground/50">·</span>
          <span className="inline-flex min-w-0 items-center gap-1.5 text-muted-foreground">
            {agent && <AgentAvatar agent={agent} size="sm" className="size-4 text-[9px]" />}
            <span className="truncate font-medium text-foreground">
              {agent?.name ?? t('agent.genericName', 'Agent')}
            </span>
          </span>
          {showActionBadge && (
            <Badge
              variant="neutral"
              className="max-w-[200px] truncate rounded-md font-mono text-[11px]"
              title={action}
            >
              {action}
            </Badge>
          )}
        </div>
      </div>

      {title && (
        <div className="max-h-24 overflow-y-auto rounded-lg border border-border/60 bg-muted/50 px-3 py-2 font-mono text-[12px] leading-relaxed text-foreground break-all">
          {title}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div>
          {detailText && (
            <button
              type="button"
              onClick={() => setShowDetail((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              {showDetail ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )}
              <span>
                {showDetail
                  ? t('interaction.hideDetails', 'Hide details')
                  : t('interaction.showDetails', 'Show details')}
              </span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {orderedOptions.map((opt) => (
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
                opt.kind === 'deny'
                  ? 'text-muted-foreground hover:bg-destructive/10 hover:text-destructive'
                  : undefined
              }
            >
              {opt.kind === 'deny' ? <X className="size-3.5" /> : <Check className="size-3.5" />}
              {optionLabel(opt)}
            </Button>
          ))}
        </div>
      </div>

      {detailText && showDetail && (
        <pre className="max-h-44 overflow-auto rounded-lg border border-border/70 bg-muted/40 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all text-foreground">
          {detailText}
        </pre>
      )}
    </div>
  )
}
