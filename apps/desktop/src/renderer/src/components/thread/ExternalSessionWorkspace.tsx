import { sessionSourceToGroup } from '@cowoo/shared'
import { ArrowDown, FileText } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useExternalSessionsStore } from '@/state/external-sessions-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { ExternalSessionFooter, ExternalSessionHeader } from './ExternalSessionChrome'
import { ExternalSessionMessageItem } from './ExternalSessionMessageItem'
import { sessionGroupLabel } from './SessionSourceIcon'

export const externalSessionAtBottomRef = { current: true }

export function ExternalSessionWorkspace() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const active = useExternalSessionsStore((s) => s.activeExternalSession)
  const transcript = useExternalSessionsStore((s) => s.transcript)
  const loading = useExternalSessionsStore((s) => s.transcriptLoading)
  const loadingOlder = useExternalSessionsStore((s) => s.loadingOlder)
  const error = useExternalSessionsStore((s) => s.transcriptError)
  const hasUnseenUpdate = useExternalSessionsStore((s) => s.hasUnseenUpdate)
  const refreshActive = useExternalSessionsStore((s) => s.refreshActiveTranscript)
  const loadOlder = useExternalSessionsStore((s) => s.loadOlderTurns)
  const markSeen = useExternalSessionsStore((s) => s.markUpdateSeen)
  const projectName = useWorkspaceStore(
    (s) => s.projects.find((p) => p.id === active?.projectId)?.name ?? ''
  )
  const scrollRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
    externalSessionAtBottomRef.current = true
  }, [])

  useEffect(() => {
    if (transcript && externalSessionAtBottomRef.current) {
      scrollToBottom()
    }
  }, [transcript?.revision, transcript?.turns.length, scrollToBottom])

  useEffect(() => {
    if (!daemon || !active) return
    const onFocus = () => void refreshActive(daemon, true)
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [daemon, active, refreshActive])

  if (!active) return null

  const sourceLabel = sessionGroupLabel(sessionSourceToGroup(active.source))
  const displayTitle = transcript?.summary.title || active.title

  return (
    <main className="@container flex min-w-0 flex-1 flex-col bg-background">
      <ExternalSessionHeader
        projectName={projectName}
        source={active.source}
        title={displayTitle}
        loading={loading}
        disabled={!daemon || loading}
        onSync={() => daemon && void refreshActive(daemon, false)}
      />

      <div
        ref={scrollRef}
        onScroll={(event) => {
          const el = event.currentTarget
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 64
          externalSessionAtBottomRef.current = atBottom
          if (atBottom && hasUnseenUpdate) markSeen()
        }}
        className="relative min-h-0 flex-1 overflow-y-auto px-6 py-5"
      >
        <div className="thread-content-column space-y-5">
          {transcript && transcript.artifacts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {transcript.artifacts.map((artifact) => (
                <button
                  key={artifact.path}
                  type="button"
                  onClick={() =>
                    useUiShellStore.getState().openTool({
                      kind: 'file',
                      projectId: active.projectId,
                      threadId: null,
                      path: artifact.path
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-2.5 py-1 font-mono text-xs text-brand-text transition hover:bg-accent"
                >
                  <FileText className="size-3.5" />
                  {artifact.name}
                </button>
              ))}
            </div>
          )}

          {transcript?.hasMoreOlder && daemon && (
            <div className="flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={loadingOlder}
                onClick={() => void loadOlder(daemon)}
              >
                {loadingOlder
                  ? t('common.loading', 'Loading…')
                  : t('externalSessions.loadOlder', 'Load earlier turns')}
              </Button>
            </div>
          )}

          {loading && !transcript && (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {t('common.loading', 'Loading…')}
            </p>
          )}

          {error && !transcript && (
            <div className="rounded-xl border border-border bg-muted/40 p-6 text-center text-sm text-muted-foreground">
              <p className="font-medium text-foreground">
                {t('externalSessions.unavailableTitle', 'Source session unavailable')}
              </p>
              <p className="mt-1 text-xs">
                {t(
                  'externalSessions.unavailableBody',
                  'This {{source}} session could not be read from disk. It may have been removed or archived by the source tool.',
                  { source: sourceLabel }
                )}
              </p>
            </div>
          )}

          {transcript?.turns.map((turn) => (
            <ExternalSessionMessageItem
              key={turn.index}
              projectId={active.projectId}
              source={active.source}
              turn={turn}
              workspaceCwd={transcript.summary.cwd}
            />
          ))}
        </div>
      </div>

      {hasUnseenUpdate && (
        <div className="flex justify-center pb-2">
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => {
              if (daemon) void refreshActive(daemon, true).then(scrollToBottom)
              else scrollToBottom()
              markSeen()
            }}
            className="rounded-full border border-brand-text/20 bg-brand-soft text-brand-text hover:bg-brand-soft/80"
          >
            <ArrowDown className="size-3" />
            {t('externalSessions.newMessages', 'New messages in source session')}
          </Button>
        </div>
      )}

      <ExternalSessionFooter
        source={active.source}
        sessionId={active.sessionId}
        title={displayTitle}
      />
    </main>
  )
}
