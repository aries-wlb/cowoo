import type { Agent } from '@cowoo/shared'
import { ArrowUp, AtSign, Square } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { MentionedAgentModelMenu } from './MentionedAgentModelMenu'
import { ComposerModelPicker } from './ComposerModelPicker'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface ComposerActionBarProps {
  readonly draftKey: string
  readonly pickerAgents: readonly Agent[]
  readonly canSend: boolean
  readonly isRunning: boolean
  readonly isAborting: boolean
  onToggleMentionPicker?(): void
  onChangeModel(agent: Agent, model: string | null): void
  onSend(): void
  onAbort(): void
}

export const ComposerActionBar = memo(function ComposerActionBar({
  draftKey,
  pickerAgents,
  canSend,
  isRunning,
  isAborting,
  onToggleMentionPicker,
  onChangeModel,
  onSend,
  onAbort
}: ComposerActionBarProps) {
  const { t } = useTranslation()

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

        {isRunning ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="default"
                size="icon"
                disabled={isAborting}
                aria-label={t('workspace.stop', 'Stop')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={onAbort}
                className="size-8 rounded-full"
              >
                <Square className="size-3 fill-current" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {t('workspace.stopTooltip', 'Stop response (press Esc twice)')}
            </TooltipContent>
          </Tooltip>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="default"
                size="icon"
                disabled={!canSend}
                aria-label={t('workspace.send', 'Send')}
                onMouseDown={(event) => event.preventDefault()}
                onClick={onSend}
                className="size-8 rounded-full"
              >
                <ArrowUp className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{t('workspace.send', 'Send')}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  )
})
