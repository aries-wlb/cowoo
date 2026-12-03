import type { Agent } from '@cowoo/shared'
import { MessageCircle, Settings2 } from 'lucide-react'
import { Popover as Primitive } from 'radix-ui'
import { useRef, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { EngineLabel } from '@/components/agents/EngineLabel'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

import { ContextUsageRing } from './ContextUsageRing'

interface AgentContactPopoverProps {
  readonly agent: Agent
  readonly children: ReactElement
  readonly threadId?: string
  readonly projectId?: string
}

export function AgentContactPopover({
  agent,
  children,
  threadId,
  projectId: sourceProjectId
}: AgentContactPopoverProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const contactCard = useRef<HTMLDivElement>(null)
  function select(configure: boolean) {
    const workspace = useWorkspaceStore.getState()
    const projectId = sourceProjectId ?? agent.projectId ?? workspace.activeProjectId
    if (!projectId) return
    setOpen(false)
    if (configure) useUiShellStore.getState().inspectAgent({ projectId, agentId: agent.id })
    else workspace.openDirectChat(projectId, agent.id)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        ref={contactCard}
        aria-label={agent.name}
        align="center"
        side="top"
        sideOffset={5}
        className="flex w-64 flex-col gap-3 p-3"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          contactCard.current?.focus()
        }}
      >
        <div className="flex items-start gap-2.5">
          <AgentAvatar agent={agent} />
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold">{agent.name}</p>
            {agent.archivedAt != null && (
              <p className="text-xs font-medium text-muted-foreground">
                {t('agent.archived', 'Archived')}
              </p>
            )}
            <p className="mt-0.5 flex text-xs text-muted-foreground">
              <span className="sr-only">{t('agent.engineLabel', 'Coding Engine')} </span>
              <EngineLabel engine={agent.engine} />
            </p>
            <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
              {agent.scopeSummary.trim() || t('agent.scopeUnset')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {agent.archivedAt == null && (
            <>
              <Button
                className="flex-1"
                variant="secondary"
                size="sm"
                onClick={() => select(false)}
              >
                <MessageCircle />
                {t('agent.directChat')}
              </Button>
              <Button className="flex-1" variant="outline" size="sm" onClick={() => select(true)}>
                <Settings2 />
                {t('agent.configure')}
              </Button>
            </>
          )}
          {threadId && <ContextUsageRing agent={agent} threadId={threadId} />}
        </div>
        <Primitive.Arrow className="fill-popover stroke-border" />
      </PopoverContent>
    </Popover>
  )
}
