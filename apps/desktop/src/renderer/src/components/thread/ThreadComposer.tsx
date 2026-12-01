import type { Agent } from '@cowoo/shared'
import { AtSign, Send } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'

interface ThreadComposerProps {
  readonly agents: readonly Agent[]
  readonly disabled?: boolean
  readonly errorMessage?: string | null
  onSend(targetAgentId: string, content: string): void
}

export function ThreadComposer({
  agents,
  disabled = false,
  errorMessage,
  onSend
}: ThreadComposerProps) {
  const { t } = useTranslation()
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)

  const activeTarget = useMemo(() => {
    if (selectedAgentId) {
      const found = agents.find((a) => a.id === selectedAgentId)
      if (found) {
        return found
      }
    }
    return agents.find((a) => a.scope !== 'builtin') ?? agents[0] ?? null
  }, [agents, selectedAgentId])

  const mentionMatch = draft.match(/(?:^|\s)@([A-Za-z0-9_-]*)$/)
  const mentionQuery = mentionMatch?.[1]?.toLowerCase() ?? null
  const showMentionMenu = menuOpen || mentionQuery !== null

  const filteredAgents = useMemo(() => {
    if (!mentionQuery) {
      return agents
    }
    return agents.filter((agent) => agent.name.toLowerCase().includes(mentionQuery))
  }, [agents, mentionQuery])

  const selectAgent = (agent: Agent) => {
    setSelectedAgentId(agent.id)
    setMenuOpen(false)
    if (mentionMatch) {
      setDraft((prev) => prev.replace(/(?:^|\s)@[A-Za-z0-9_-]*$/, '').trimStart())
    }
  }

  const handleSubmit = () => {
    const trimmed = draft.trim()
    if (!trimmed || !activeTarget || disabled) {
      return
    }
    // Allow inline leading "@Agent message" override for single-target routing.
    const leadingMention = trimmed.match(/^@([A-Za-z0-9_-]+)\s+([\s\S]+)$/)
    if (leadingMention) {
      const explicitTarget = agents.find(
        (a) => a.name.toLowerCase() === leadingMention[1]!.toLowerCase()
      )
      if (explicitTarget) {
        setSelectedAgentId(explicitTarget.id)
        onSend(explicitTarget.id, leadingMention[2]!.trim())
        setDraft('')
        return
      }
    }
    onSend(activeTarget.id, trimmed)
    setDraft('')
  }

  return (
    <div className="shrink-0 px-6 pb-5 pt-2">
      <div className="relative mx-auto max-w-2xl">
        {showMentionMenu && filteredAgents.length > 0 && (
          <div className="absolute bottom-full left-0 z-30 mb-2 w-72 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg">
            <ul className="space-y-0.5">
              {filteredAgents.map((agent) => (
                <li key={agent.id}>
                  <button
                    type="button"
                    onClick={() => selectAgent(agent)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition hover:bg-accent',
                      activeTarget?.id === agent.id && 'bg-brand-soft text-brand-text'
                    )}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <AgentAvatar agent={agent} size="sm" />
                      <span className="truncate font-medium">@{agent.name}</span>
                    </span>
                    <Badge variant="neutral">{agent.engine}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {errorMessage && (
          <div className="mb-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
            {errorMessage}
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-xs transition focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand-text transition hover:opacity-85"
          >
            <AtSign className="size-3" />
            <span>{activeTarget ? activeTarget.name : 'Agent'}</span>
          </button>

          <input
            type="text"
            value={draft}
            disabled={disabled || !activeTarget}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && showMentionMenu) {
                setMenuOpen(false)
                return
              }
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                handleSubmit()
              }
            }}
            placeholder={t(
              'workspace.composerPlaceholder',
              'Type @ to mention an agent, or send a message to the selected teammate...'
            )}
            className="w-full bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
          />

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="default"
                size="icon"
                disabled={disabled || !activeTarget || !draft.trim()}
                onClick={handleSubmit}
              >
                <Send className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">{t('workspace.send', 'Send')}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}
