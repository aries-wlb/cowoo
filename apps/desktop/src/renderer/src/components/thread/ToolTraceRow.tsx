import type { MessageStep } from '@cowoo/shared'
import {
  ArrowRightLeft,
  Brain,
  ChevronRight,
  FileText,
  FolderTree,
  Loader2,
  PencilLine,
  Search,
  SquareTerminal,
  Wrench,
  type LucideIcon
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FoldContent } from '@/components/ui/fold-content'
import { cn } from '@/lib/class-names'
import {
  describeToolStep,
  formatDuration,
  toolStepLineDelta,
  type ToolStepKind
} from './step-summary-formatter'
import { toolOutputFoldKey, useTraceFoldStore } from '@/state/trace-fold-state'

type ToolStep = Extract<MessageStep, { kind: 'tool' }>

const KIND_ICONS: Record<ToolStepKind, LucideIcon> = {
  read: FileText,
  edit: PencilLine,
  list: FolderTree,
  search: Search,
  command: SquareTerminal,
  memory: Brain,
  handoff: ArrowRightLeft,
  other: Wrench
}

export function ToolTraceRow({
  messageId,
  step
}: {
  readonly messageId: string
  readonly step: ToolStep
}) {
  const showOutput = useTraceFoldStore((s) =>
    s.expandedToolOutputs.has(toolOutputFoldKey(messageId, step.toolCallId))
  )
  const toggleToolOutput = useTraceFoldStore((s) => s.toggleToolOutput)
  const { t } = useTranslation()
  const { kind, verb, target } = describeToolStep(step, t)
  const delta = toolStepLineDelta(step)
  const hasOutput = Boolean(step.output?.trim())
  const failed = step.status === 'error'
  const running = step.status === 'running'
  const elapsed = step.finishedAt !== undefined ? step.finishedAt - step.startedAt : 0
  const Icon = running ? Loader2 : KIND_ICONS[kind]
  const Row = hasOutput ? 'button' : 'div'

  return (
    <li>
      <Row
        {...(hasOutput && {
          type: 'button' as const,
          'aria-expanded': showOutput,
          onClick: () => toggleToolOutput(messageId, step.toolCallId)
        })}
        className={cn(
          'group -mx-1.5 flex w-[calc(100%+0.75rem)] min-w-0 items-center gap-2 rounded-md px-1.5 py-0.5 text-left text-[12.5px] leading-5 text-muted-foreground',
          hasOutput && 'transition hover:bg-accent/60 hover:text-foreground'
        )}
      >
        <Icon
          aria-hidden="true"
          className={cn(
            'size-3.5 shrink-0',
            running
              ? 'animate-spin text-brand-text'
              : failed
                ? 'text-destructive'
                : 'text-muted-foreground/70'
          )}
        />
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className={cn('shrink-0', failed && 'text-destructive')}>{verb}</span>
          {target && (
            <span
              title={target}
              className={cn(
                'truncate font-mono text-[11.5px]',
                failed ? 'text-destructive/80' : 'text-brand-text'
              )}
            >
              {target}
            </span>
          )}
          {delta && (
            <span className="shrink-0 font-mono text-[11px] tabular-nums">
              {delta.added > 0 && <span className="text-status-ready">+{delta.added}</span>}
              {delta.removed > 0 && <span className="ml-1 text-destructive">−{delta.removed}</span>}
            </span>
          )}
          {running && <span className="shrink-0">…</span>}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1 pl-2 text-[11px] tabular-nums text-muted-foreground/70">
          {elapsed >= 1000 && formatDuration(elapsed)}
          {hasOutput && (
            <ChevronRight
              aria-hidden="true"
              className={cn(
                'size-3 opacity-0 transition group-hover:opacity-100 motion-safe:duration-150',
                showOutput && 'rotate-90 opacity-100'
              )}
            />
          )}
        </span>
      </Row>

      {step.output && (
        <FoldContent open={showOutput}>
          <pre
            className={cn(
              'mt-1 mb-1.5 ml-5.5 max-h-48 overflow-auto rounded-md border border-border/70 bg-muted/50 px-2.5 py-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words select-text',
              failed ? 'text-destructive/90' : 'text-muted-foreground'
            )}
          >
            {step.output.slice(0, 2000)}
          </pre>
        </FoldContent>
      )}
    </li>
  )
}
