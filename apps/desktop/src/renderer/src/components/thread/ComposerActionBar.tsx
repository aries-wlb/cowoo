import type { Agent, EngineModelCatalog } from '@cowoo/shared'
import { ArrowUp, AtSign } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ModelSelect } from '@/components/agents/ModelSelect'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ContextUsageRing } from './ContextUsageRing'

interface ComposerActionBarProps {
  readonly threadId: string
  readonly activeTarget: Agent | null
  readonly catalog?: EngineModelCatalog
  readonly canSend: boolean
  onToggleMentionPicker(): void
  onChangeModel(agent: Agent, model: string | null): void
  onSend(): void
}

export const ComposerActionBar = memo(function ComposerActionBar({
  threadId,
  activeTarget,
  catalog,
  canSend,
  onToggleMentionPicker,
  onChangeModel,
  onSend
}: ComposerActionBarProps) {
  const { t } = useTranslation()

  const activeContextWindow = useMemo(() => {
    if (!activeTarget || !catalog) {
      return undefined
    }
    const resolvedId = activeTarget.model ?? catalog.defaultModel
    return catalog.models.find((m) => m.id === resolvedId)?.contextWindow
  }, [activeTarget, catalog])

  return (
    <div className="mt-1 flex items-center justify-between gap-2 px-1 pt-1">
      <div className="flex min-w-0 items-center gap-1.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onMouseDown={(event) => event.preventDefault()}
              onClick={onToggleMentionPicker}
            >
              <AtSign className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            {t('workspace.mentionAgent', 'Mention agent (@)')}
          </TooltipContent>
        </Tooltip>

        {activeTarget && (
          <>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-muted/80 py-0.5 pr-2.5 pl-1 text-xs font-medium text-foreground">
              <AgentAvatar agent={activeTarget} size="sm" className="size-5 text-[9px]" />
              <span>{activeTarget.name}</span>
            </span>

            <ModelSelect
              value={activeTarget.model}
              catalog={catalog}
              onChange={(model) => onChangeModel(activeTarget, model)}
              triggerClassName="h-7 w-auto min-w-[136px] max-w-[240px] border-none bg-transparent px-2 text-xs text-muted-foreground shadow-none hover:bg-accent hover:text-foreground"
            />
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <ContextUsageRing
          threadId={threadId}
          agentId={activeTarget?.id ?? null}
          contextWindow={activeContextWindow}
        />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="default"
              size="icon"
              disabled={!canSend}
              onMouseDown={(event) => event.preventDefault()}
              onClick={onSend}
              className="size-8 rounded-full"
            >
              <ArrowUp className="size-4" strokeWidth={2.25} />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{t('workspace.send', 'Send')}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
})
