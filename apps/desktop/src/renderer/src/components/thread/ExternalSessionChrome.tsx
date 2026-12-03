import {
  formatSessionRefKey,
  mentionToken,
  sessionSourceToGroup,
  type ExternalSessionSourceKind
} from '@cowoo/shared'
import { Check, Copy, Lock, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SessionSourceIcon, sessionGroupLabel } from './SessionSourceIcon'

export function ExternalSessionHeader({
  projectName,
  source,
  title,
  loading,
  disabled,
  onSync
}: {
  readonly projectName: string
  readonly source: ExternalSessionSourceKind
  readonly title: string
  readonly loading: boolean
  readonly disabled: boolean
  readonly onSync: () => void
}) {
  const { t } = useTranslation()
  const sourceLabel = sessionGroupLabel(sessionSourceToGroup(source))

  return (
    <header className="titlebar-drag flex h-[var(--app-header-height)] shrink-0 items-center justify-between gap-2 border-b border-border px-4">
      <div className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
        {projectName && (
          <>
            <span className="truncate">{projectName}</span>
            <span aria-hidden="true">›</span>
          </>
        )}
        <SessionSourceIcon source={source} className="size-3.5" />
        <span className="shrink-0">{sourceLabel}</span>
        <span aria-hidden="true">›</span>
        <span className="truncate font-semibold text-foreground">{title}</span>
      </div>

      <div className="titlebar-no-drag flex shrink-0 items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          <Lock className="size-3" />
          {t('externalSessions.readOnlyLiveBadge', 'Read-only · Live')}
        </span>
        <Button type="button" variant="outline" size="xs" disabled={disabled} onClick={onSync}>
          <RefreshCw className={`size-3 ${loading ? 'animate-spin' : ''}`} />
          {t('externalSessions.syncNow', 'Sync')}
        </Button>
      </div>
    </header>
  )
}

export function ExternalSessionFooter({
  source,
  sessionId,
  title
}: {
  readonly source: ExternalSessionSourceKind
  readonly sessionId: string
  readonly title: string
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const sourceLabel = sessionGroupLabel(sessionSourceToGroup(source))

  const handleCopyMention = () => {
    const token = mentionToken({
      kind: 'session',
      path: formatSessionRefKey({ source, sessionId }),
      name: title,
      source
    })
    void navigator.clipboard.writeText(`${token} `).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    })
  }

  return (
    <footer className="shrink-0 px-6 pb-5 pt-2">
      <div className="thread-content-column">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-2">
            <Lock className="size-3.5 shrink-0" />
            <span className="truncate">
              {t(
                'externalSessions.readOnlyFooter',
                '{{source}} session is live read-only and cannot receive messages here. Reference it with @ in any task thread.',
                { source: sourceLabel }
              )}
            </span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            className="shrink-0"
            onClick={handleCopyMention}
          >
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
            {copied
              ? t('externalSessions.copiedMention', 'Copied')
              : t('externalSessions.copyMention', 'Copy @ mention')}
          </Button>
        </div>
      </div>
    </footer>
  )
}
