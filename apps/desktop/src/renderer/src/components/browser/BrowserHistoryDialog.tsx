import type { BrowserHistoryPage } from '@cowoo/shared'
import { ChevronLeft, ChevronRight, Globe, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { daemonFetch } from '@/lib/daemon-client'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'

interface BrowserHistoryDialogProps {
  readonly open: boolean
  onOpenChange(open: boolean): void
}

const PAGE_SIZE = 20

export function BrowserHistoryDialog({ open, onOpenChange }: BrowserHistoryDialogProps) {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const [filter, setFilter] = useState({ query: '', page: 1 })
  const [state, setState] = useState<{ data: BrowserHistoryPage | null; loading: boolean }>({
    data: null,
    loading: false
  })
  const { query, page } = filter
  const { data, loading } = state

  const loadPage = useCallback(async () => {
    if (!daemon || !open) return
    setState((prev) => ({ ...prev, loading: true }))
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        ...(query.trim() ? { q: query.trim() } : {})
      })
      const next = await daemonFetch<BrowserHistoryPage>(daemon, `/api/browser/history?${params}`)
      setState({ data: next, loading: false })
    } catch {
      setState({ data: null, loading: false })
    }
  }, [daemon, open, page, query])

  useEffect(() => {
    void loadPage()
  }, [loadPage])

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  async function handleDelete(id: string) {
    if (!daemon) return
    await daemonFetch(daemon, `/api/browser/history/${id}`, { method: 'DELETE' })
    void loadPage()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80vh] max-w-xl flex-col">
        <DialogHeader>
          <DialogTitle>{t('browser.history', 'History')}</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/35 px-2.5 py-1.5">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            placeholder={t('browser.searchHistoryPlaceholder', 'Search history...')}
            className="w-full min-w-0 bg-transparent text-xs text-foreground outline-none"
            onChange={(event) => setFilter({ query: event.target.value, page: 1 })}
          />
        </div>

        <div className="mt-3 min-h-48 flex-1 overflow-y-auto divide-y divide-border rounded-lg border border-border">
          {loading && !data ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              {t('common.loading', 'Loading...')}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              {t('browser.historyEmpty', 'No browsing history yet.')}
            </div>
          ) : (
            data.items.map((entry) => (
              <div
                key={entry.id}
                className="group flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/40"
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  onClick={() => {
                    useUiShellStore.getState().openBrowserTab(entry.url)
                    onOpenChange(false)
                  }}
                >
                  {entry.faviconUrl ? (
                    <img src={entry.faviconUrl} alt="" className="size-4 shrink-0 rounded-xs" />
                  ) : (
                    <Globe className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-foreground">
                      {entry.title || entry.url}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">{entry.url}</div>
                  </div>
                </button>
                <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                  {new Date(entry.visitedAt).toLocaleString()}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('common.delete', 'Delete')}
                  className="opacity-0 group-hover:opacity-100"
                  onClick={() => void handleDelete(entry.id)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
          <span>{t('browser.historyCount', { count: data?.total ?? 0 })}</span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={page <= 1}
              onClick={() => setFilter((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <span className="tabular-nums">
              {page} / {totalPages}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={page >= totalPages}
              onClick={() =>
                setFilter((prev) => ({ ...prev, page: Math.min(totalPages, prev.page + 1) }))
              }
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
