import type { ExternalSessionGroupKey } from '@cowoo/shared'
import { ChevronRight, Search, X } from 'lucide-react'
import { memo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { SessionSourceIcon, sessionGroupLabel } from '@/components/thread/SessionSourceIcon'
import { SectionLabel } from '@/components/ui/section-label'
import { cn } from '@/lib/class-names'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SidebarExternalSessionItem } from './SidebarExternalSessionItem'

export const SidebarExternalSessionSection = memo(function SidebarExternalSessionSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const isChatView = useUiShellStore((s) => s.workspaceView === 'chat')
  const data = useExternalSessionsStore((s) => s.externalSessions)
  const loading = useExternalSessionsStore((s) => s.externalLoading)
  const query = useExternalSessionsStore((s) => s.externalQuery)
  const expanded = useExternalSessionsStore((s) => s.sectionExpanded)
  const groupExpandedByKey = useExternalSessionsStore((s) => s.groupExpandedByKey)
  const activeExternal = useExternalSessionsStore((s) => s.activeExternalSession)
  const toggleSection = useExternalSessionsStore((s) => s.toggleSectionExpanded)
  const toggleGroup = useExternalSessionsStore((s) => s.toggleGroupExpanded)
  const setQuery = useExternalSessionsStore((s) => s.setExternalQuery)
  const loadSessions = useExternalSessionsStore((s) => s.loadExternalSessions)
  const loadMore = useExternalSessionsStore((s) => s.loadMoreGroupSessions)

  useEffect(() => {
    if (daemon && !data && !loading) {
      void loadSessions(daemon)
    }
  }, [daemon, data, loading, loadSessions])

  useEffect(() => {
    if (!daemon || !expanded) return
    const timer = window.setTimeout(() => {
      void loadSessions(daemon, { query })
    }, 150)
    return () => window.clearTimeout(timer)
  }, [daemon, expanded, query, loadSessions])

  const groups = data?.groups ?? []
  const total = data?.total ?? 0
  const isSearching = query.trim().length > 0

  return (
    <section className="space-y-1.5">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => {
          const willOpen = toggleSection()
          if (willOpen && daemon) {
            void loadSessions(daemon, { query, refresh: true })
          }
        }}
        className="flex w-full items-center justify-between rounded-md px-2 py-0.5 text-left transition hover:text-foreground"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <ChevronRight
            className={cn(
              'size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out',
              expanded && 'rotate-90'
            )}
          />
          <SectionLabel>{t('externalSessions.sidebarTitle', 'External Sessions')}</SectionLabel>
        </span>
        {total > 0 && (
          <span className="text-[11px] tabular-nums text-muted-foreground">{total}</span>
        )}
      </button>

      {expanded && (
        <div className="space-y-1.5">
          <div className="relative px-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('externalSessions.searchPlaceholder', 'Search external sessions…')}
              aria-label={t('externalSessions.searchPlaceholder', 'Search external sessions…')}
              className="h-7 w-full rounded-lg border border-border/70 bg-background/60 pr-7 pl-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label={t('common.clear', 'Clear')}
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          {loading && groups.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              {t('common.loading', 'Loading…')}
            </p>
          ) : groups.length === 0 ? (
            <p className="px-2 py-1 text-xs text-muted-foreground">
              {t('externalSessions.emptyGlobal', 'No external sessions found.')}
            </p>
          ) : (
            <div className="space-y-1">
              {groups.map((group) => {
                const groupKey: ExternalSessionGroupKey = group.group
                const isGroupOpen = isSearching || (groupExpandedByKey[groupKey] ?? false)
                return (
                  <div key={groupKey} className="space-y-0.5">
                    <button
                      type="button"
                      aria-expanded={isGroupOpen}
                      onClick={() => toggleGroup(groupKey)}
                      className="flex h-7 w-full items-center justify-between rounded-lg px-2 text-xs text-sidebar-foreground transition hover:bg-sidebar-accent hover:text-foreground"
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <ChevronRight
                          className={cn(
                            'size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out',
                            isGroupOpen && 'rotate-90'
                          )}
                        />
                        <SessionSourceIcon source={groupKey} className="size-3.5" />
                        <span className="truncate font-medium">{sessionGroupLabel(groupKey)}</span>
                      </span>
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        {group.total}
                      </span>
                    </button>

                    {isGroupOpen && (
                      <ul className="space-y-0.5">
                        {group.sessions.map((session) => (
                          <SidebarExternalSessionItem
                            key={session.sessionKey}
                            session={session}
                            active={
                              isChatView &&
                              activeExternal?.source === session.source &&
                              activeExternal?.sessionId === session.sessionId
                            }
                          />
                        ))}
                        {group.hasMore && daemon && (
                          <li>
                            <button
                              type="button"
                              onClick={() => void loadMore(daemon, groupKey)}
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
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
})
