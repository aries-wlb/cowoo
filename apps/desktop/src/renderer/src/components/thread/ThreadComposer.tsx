import { Send } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface ThreadComposerProps {
  onSend?(content: string): void
}

export function ThreadComposer({ onSend }: ThreadComposerProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState('')

  const handleSubmit = () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      return
    }
    onSend?.(trimmed)
    setDraft('')
  }

  return (
    <div className="shrink-0 px-6 pb-5 pt-2">
      <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 shadow-xs transition focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring">
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              handleSubmit()
            }
          }}
          placeholder={t(
            'workspace.composerPlaceholder',
            'Mention @Agent to route a turn, or run /learn to train a role...'
          )}
          className="w-full bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="default"
              size="icon"
              disabled={!draft.trim()}
              onClick={handleSubmit}
            >
              <Send className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">{t('workspace.send', 'Send')}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}
