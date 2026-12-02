import type { Agent } from '@cowoo/shared'
import { MessageCircle, Settings2 } from 'lucide-react'
import { Popover as Primitive } from 'radix-ui'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function AgentContactPopover({ agent, children }: { agent: Agent; children: ReactElement }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  function select(configure: boolean) {
    const workspace = useWorkspaceStore.getState()
    const projectId = agent.projectId ?? workspace.activeProjectId
    if (!projectId) return
    setOpen(false)
    if (configure) useUiShellStore.getState().inspectAgent({ projectId, agentId: agent.id })
    else workspace.openDirectChat(projectId, agent.id)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        aria-label={agent.name}
        align="center"
        side="top"
        sideOffset={5}
        className="flex w-64 flex-col gap-3 p-3"
      >
        <div className="flex items-start gap-2.5">
          <AgentAvatar agent={agent} size="sm" />
          <div className="min-w-0">
            <p className="break-words text-[13px] font-semibold">{agent.name}</p>
            <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground">
              {agent.scopeSummary.trim() || t('agent.scopeUnset')}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button className="flex-1" variant="secondary" size="sm" onClick={() => select(false)}>
            <MessageCircle />
            {t('agent.directChat')}
          </Button>
          <Button className="flex-1" variant="outline" size="sm" onClick={() => select(true)}>
            <Settings2 />
            {t('agent.configure')}
          </Button>
        </div>
        <Primitive.Arrow className="fill-popover stroke-border" />
      </PopoverContent>
    </Popover>
  )
}
