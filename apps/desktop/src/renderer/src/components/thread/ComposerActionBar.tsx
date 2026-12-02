import type { Agent, EngineModelCatalog } from '@cowoo/shared'
import { ArrowUp, AtSign } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { MentionedAgentModelMenu } from './MentionedAgentModelMenu'
import { ComposerModelPicker } from './ComposerModelPicker'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { ContextUsageRing } from './ContextUsageRing'

interface ComposerActionBarProps {
  readonly draftKey: string
  readonly threadId: string
  readonly activeTarget: Agent | null
  readonly pickerAgents: readonly Agent[]
  readonly catalog?: EngineModelCatalog
  readonly canSend: boolean
  onToggleMentionPicker?(): void
  onChangeModel(agent: Agent, model: string | null): void
  onSend(): void
}

export const ComposerActionBar = memo(function ComposerActionBar({
  draftKey,
  threadId,
  activeTarget,
  pickerAgents,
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
    <div className="mt-2.5 flex items-center justify-between gap-3 pt-1">
      <div className="flex min-w-0 items-center gap-2">
        {onToggleMentionPicker && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onMouseDown={(event) => event.preventDefault()}
                onClick={onToggleMentionPicker}
                className="size-8 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <AtSign className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {t('workspace.mentionAgent', 'Mention agent (@)')}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3">
        {pickerAgents.length > 1 ? (
          <MentionedAgentModelMenu
            agents={pickerAgents}
            draftKey={draftKey}
            onChange={onChangeModel}
          />
        ) : (
          pickerAgents[0] && (
            <ComposerModelPicker
              agent={pickerAgents[0]}
              draftKey={draftKey}
              onChange={onChangeModel}
            />
          )
        )}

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
              <ArrowUp className="size-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{t('workspace.send', 'Send')}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
})
