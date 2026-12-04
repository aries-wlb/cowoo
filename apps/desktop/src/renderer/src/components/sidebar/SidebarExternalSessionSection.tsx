import type { ExternalSessionGroupKey } from '@cowoo/shared'
import { LoaderCircle, Search, X } from 'lucide-react'
import { memo, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { SessionSourceIcon, sessionGroupLabel } from '@/components/thread/SessionSourceIcon'
import { cn } from '@/lib/class-names'
import type { ExternalSessionFilter } from '@/state/external-sessions-client'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SidebarExternalSessionItem } from './SidebarExternalSessionItem'

function pillClass(active: boolean) {
  return cn(
    'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
    active
      ? 'border-primary/30 bg-brand-soft text-brand-text'
      : 'border-border/70 bg-background/50 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
  )
}

export const SidebarExternalSessionSection = memo(function SidebarExternalSessionSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const isChatView = useUiShellStore((s) => s.workspaceView === 'chat')
  const data = useExternalSessionsStore((s) => s.externalSessions)
  const loading = useExternalSessionsStore((s) => s.externalLoading)
  const query = useExternalSessionsStore((s) => s.externalQuery)
  const selectedGroup = useExternalSessionsStore((s) => s.selectedGroup)
  const availableGroups = useExternalSessionsStore((s) => s.availableGroups)
  const activeExternal = useExternalSessionsStore((s) => s.activeExternalSession)
  const setQuery = useExternalSessionsStore((s) => s.setExternalQuery)
  const setSelectedGroup = useExternalSessionsStore((s) => s.setSelectedGroup)
  const loadSessions = useExternalSessionsStore((s) => s.loadExternalSessions)
  const loadMore = useExternalSessionsStore((s) => s.loadMoreExternalSessions)

  const mountedRef = useRef(false)
  const prevQueryRef = useRef(query)

  useEffect(() => {
    if (!daemon) return
    if (!mountedRef.current) {
      mountedRef.current = true
      prevQueryRef.current = query
      void loadSessions(daemon, { group: selectedGroup, query, refresh: true, reuse: true })
      return
    }
    if (query !== prevQueryRef.current) {
      prevQueryRef.current = query
      const timer = window.setTimeout(() => {
        void loadSessions(daemon, { group: selectedGroup, query })
      }, 150)
      return () => window.clearTimeout(timer)
    }
    void loadSessions(daemon, { group: selectedGroup, query })
  }, [daemon, selectedGroup, query, loadSessions])

  const sessions = data?.sessions ?? []
  const filterGroups: readonly ExternalSessionGroupKey[] =
    availableGroups.length > 0 ? availableGroups : (data?.groups.map((g) => g.group) ?? [])

  const handleSelectFilter = (next: ExternalSessionFilter) => {
    if (next !== selectedGroup) setSelectedGroup(next)
  }

  return (
    <section className="space-y-2">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('externalSessions.searchPlaceholder', 'Search external sessions…')}
          aria-label={t('externalSessions.searchPlaceholder', 'Search external sessions…')}
          className="h-7.5 w-full rounded-lg border border-border/70 bg-background/70 pr-7 pl-7.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            aria-label={t('common.clear', 'Clear')}
            onClick={() => setQuery('')}
            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </div>

      {filterGroups.length > 0 && (
        <div
          role="group"
          aria-label={t('externalSessions.sidebarTitle', 'External Sessions')}
          className="flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            aria-pressed={selectedGroup === 'all'}
            onClick={() => handleSelectFilter('all')}
            className={pillClass(selectedGroup === 'all')}
          >
            {t('externalSessions.filterAll', 'All')}
          </button>
          {filterGroups.map((group) => (
            <button
              key={group}
              type="button"
              aria-pressed={selectedGroup === group}
              onClick={() => handleSelectFilter(group)}
              className={pillClass(selectedGroup === group)}
            >
              <SessionSourceIcon source={group} className="size-3" />
              <span>{sessionGroupLabel(group)}</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <p
          role="status"
          className="flex items-center gap-2 px-2 py-2 text-xs text-muted-foreground"
        >
          <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 motion-safe:animate-spin" />
          {t('common.loading', 'Loading…')}
        </p>
      ) : sessions.length === 0 ? (
        <p className="px-2 py-2 text-xs text-muted-foreground">
          {t('externalSessions.emptyGlobal', 'No external sessions found.')}
        </p>
      ) : (
        <ul className="space-y-0.5">
          {sessions.map((session) => (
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
          {data?.hasMore && daemon && (
            <li>
              <button
                type="button"
                onClick={() => void loadMore(daemon)}
                className="w-full rounded-lg px-2 py-1.5 text-center text-xs text-muted-foreground transition hover:bg-sidebar-accent hover:text-foreground"
              >
                {t('externalSessions.loadMore', 'Load more…')}
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  )
})
