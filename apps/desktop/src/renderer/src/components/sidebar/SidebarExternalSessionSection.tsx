import type { ExternalSessionGroupKey } from '@cowoo/shared'
import { ChevronRight } from 'lucide-react'
import { memo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { SessionSourceIcon, sessionGroupLabel } from '@/components/thread/SessionSourceIcon'
import { cn } from '@/lib/class-names'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SidebarExternalSessionItem } from './SidebarExternalSessionItem'

interface SidebarExternalSessionSectionProps {
  readonly projectId: string
}

export const SidebarExternalSessionSection = memo(function SidebarExternalSessionSection({
  projectId
}: SidebarExternalSessionSectionProps) {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const data = useExternalSessionsStore((s) => s.byProject[projectId])
  const loading = useExternalSessionsStore((s) => Boolean(s.loadingByProject[projectId]))
  const expanded = useExternalSessionsStore((s) => s.sectionExpandedByProject[projectId] ?? false)
  const groupExpandedByKey = useExternalSessionsStore((s) => s.groupExpandedByKey)
  const activeExternal = useExternalSessionsStore((s) => s.activeExternalSession)
  const toggleSection = useExternalSessionsStore((s) => s.toggleSectionExpanded)
  const toggleGroup = useExternalSessionsStore((s) => s.toggleGroupExpanded)
  const loadSessions = useExternalSessionsStore((s) => s.loadProjectExternalSessions)
  const loadMore = useExternalSessionsStore((s) => s.loadMoreGroupSessions)

  useEffect(() => {
    if (daemon && !data && !loading) {
      void loadSessions(daemon, projectId)
    }
  }, [daemon, projectId, data, loading, loadSessions])

  const groups = data?.groups ?? []
  const total = data?.total ?? 0

  return (
    <div className="pt-1">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          const willOpen = toggleSection(projectId)
          if (willOpen && daemon) {
            void loadSessions(daemon, projectId, true)
          }
        }}
        className="flex h-7 w-full items-center justify-between rounded-lg px-2 text-xs text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <ChevronRight
            className={cn(
              'size-3.5 shrink-0 transition-transform duration-200 ease-out',
              expanded && 'rotate-90'
            )}
          />
          <span className="truncate font-medium">
            {t('externalSessions.sidebarTitle', 'External Sessions')}
          </span>
        </span>
        {total > 0 && (
          <span className="text-[11px] tabular-nums text-muted-foreground/80">{total}</span>
        )}
      </button>

      {expanded && (
        <div className="mt-1 space-y-1">
          {loading && groups.length === 0 ? (
            <p className="px-4 py-1 text-xs text-muted-foreground">
              {t('common.loading', 'Loading…')}
            </p>
          ) : groups.length === 0 ? (
            <p className="px-4 py-1 text-xs text-muted-foreground">
              {t('externalSessions.emptyProject', 'No external sessions matched.')}
            </p>
          ) : (
            groups.map((group) => {
              const groupKey: ExternalSessionGroupKey = group.group
              const isGroupOpen = groupExpandedByKey[`${projectId}:${groupKey}`] ?? false
              return (
                <div key={groupKey} className="space-y-0.5">
                  <button
                    type="button"
                    aria-expanded={isGroupOpen}
                    onClick={() => toggleGroup(projectId, groupKey)}
                    className="flex h-7 w-full items-center justify-between rounded-lg pr-2 pl-4 text-xs text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
                  >
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <ChevronRight
                        className={cn(
                          'size-3 shrink-0 transition-transform duration-200 ease-out',
                          isGroupOpen && 'rotate-90'
                        )}
                      />
                      <SessionSourceIcon source={groupKey} className="size-3.5 opacity-80" />
                      <span className="truncate font-medium">{sessionGroupLabel(groupKey)}</span>
                    </span>
                    <span className="text-[11px] tabular-nums text-muted-foreground/80">
                      {group.total}
                    </span>
                  </button>

                  {isGroupOpen && (
                    <ul className="space-y-0.5">
                      {group.sessions.map((session) => (
                        <SidebarExternalSessionItem
                          key={session.sessionKey}
                          projectId={projectId}
                          session={session}
                          active={
                            activeExternal?.source === session.source &&
                            activeExternal?.sessionId === session.sessionId
                          }
                        />
                      ))}
                      {group.hasMore && daemon && (
                        <li>
                          <button
                            type="button"
                            onClick={() => void loadMore(daemon, projectId, groupKey)}
                            className="w-full rounded-lg py-1 pr-2 pl-7 text-left text-xs text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
                          >
                            {t('externalSessions.loadMore', 'Load more…')}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
})
