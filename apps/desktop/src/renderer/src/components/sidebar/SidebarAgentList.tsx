import type { Agent } from '@cowoo/shared'
import { Bot } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { SectionLabel } from '@/components/ui/section-label'

interface SidebarAgentListProps {
  readonly agents: readonly Agent[]
}

export function SidebarAgentList({ agents }: SidebarAgentListProps) {
  const { t } = useTranslation()

  return (
    <section>
      <div className="mb-1 px-2">
        <SectionLabel>{t('sidebar.agents', 'Agents')}</SectionLabel>
      </div>
      <ul className="space-y-0.5">
        {agents.map((agent) => (
          <li
            key={agent.id}
            className="flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] text-sidebar-foreground transition hover:bg-sidebar-accent/70"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Bot className="size-3.5 shrink-0 text-brand-text" />
              <span className="truncate">@{agent.name}</span>
            </span>
            <Badge variant="neutral">{agent.engine}</Badge>
          </li>
        ))}
      </ul>
    </section>
  )
}
