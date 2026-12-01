import type { Thread } from '@cowoo/shared'
import { MessageSquarePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/section-label'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/class-names'

interface SidebarThreadListProps {
  readonly threads: readonly Thread[]
  readonly activeThreadId: string | null
  onSelectThread(threadId: string): void
  onCreateThread(): void
}

export function SidebarThreadList({
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread
}: SidebarThreadListProps) {
  const { t } = useTranslation()

  return (
    <section>
      <div className="mb-1 flex items-center justify-between px-2">
        <SectionLabel>{t('sidebar.threads', 'Threads')}</SectionLabel>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost-sidebar" size="icon-xs" onClick={onCreateThread}>
              <MessageSquarePlus className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">{t('sidebar.newThread', 'New Thread')}</TooltipContent>
        </Tooltip>
      </div>
      {threads.length === 0 ? (
        <p className="px-2 py-1 text-xs text-muted-foreground">
          {t('sidebar.noThreads', 'No threads yet.')}
        </p>
      ) : (
        <ul className="space-y-0.5">
          {threads.map((thread) => {
            const isActive = thread.id === activeThreadId
            return (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] transition',
                    isActive
                      ? 'bg-sidebar-accent font-medium text-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground'
                  )}
                >
                  <span className="truncate">{thread.title}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
