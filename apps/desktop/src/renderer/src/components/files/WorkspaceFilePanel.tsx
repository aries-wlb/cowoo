import { usageDuration, type FileBrowserPreview, type FilePreview } from '@cowoo/shared'
import { Code, Eye, Save } from 'lucide-react'
import { lazy, memo, Suspense, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FileMarkdown } from './FileMarkdown'
import { Button } from '@/components/ui/button'
import { daemonFetch } from '@/lib/daemon-client'
import { useGitReviewStore } from '@/state/git-review-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { toolTabId, type WorkspaceFileTab } from '@/state/workspace-tool-tabs'
import type { FileEditorSession } from './FileCodePreview'
import { WorkspaceImage, FileUnavailable } from './WorkspaceImage'
import { FileAddressBar } from './FileAddressBar'
import { useWorkspaceFileRequest } from './use-workspace-file-request'

const FileCodePreview = lazy(() => import('./FileCodePreview'))
const markdownPath = /\.(?:md|markdown|mdown)$/i

export const WorkspaceFilePanel = memo(function WorkspaceFilePanel({
  tab
}: {
  tab: WorkspaceFileTab
}) {
  const { t } = useTranslation()
  const result = useWorkspaceFileRequest<FileBrowserPreview>(
    tab,
    'preview',
    tab.path,
    true,
    tab.dirty,
    (settled, elapsedMs) => {
      const common = {
        name: 'file_preview_finished',
        has_line: tab.line != null,
        load_time: usageDuration(elapsedMs)
      } as const
      if ('error' in settled) {
        window.cowooDesktop?.recordUsage({
          ...common,
          file_type: 'unknown',
          outcome: 'failure',
          failure_kind: settled.error.includes('Daemon 404') ? 'not_found' : 'request_failed'
        })
        return
      }
      const file = settled.data
      const fileType =
        'kind' in file ? file.kind : markdownPath.test(file.path) ? 'markdown' : 'text'
      window.cowooDesktop?.recordUsage({
        ...common,
        file_type: fileType,
        outcome: fileType === 'unsupported' ? 'failure' : 'success'
      })
    }
  )
  const file = result?.data
  const stale = result?.stale ?? false
  const id = toolTabId(tab)
  useEffect(() => {
    if (file)
      useUiShellStore
        .getState()
        .updateFileTab(id, { workspacePath: stale ? null : file.workspacePath })
  }, [file, id, stale])
  if (!file || 'kind' in file)
    return (
      <section className="flex h-full flex-col">
        <FileAddressBar
          workspace={tab}
          file={file ?? { path: tab.path, workspacePath: tab.workspacePath ?? null }}
        />
        {!result ? (
          <p className="p-3 text-xs text-muted-foreground">{t('files.loading')}</p>
        ) : file?.kind === 'image' ? (
          <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-4">
            <WorkspaceImage workspace={tab} src={file.path} alt={file.path.split(/[\\/]/).pop()} />
          </div>
        ) : (
          <FileUnavailable name={tab.path} missing={result.error?.includes('Daemon 404')} />
        )}
      </section>
    )
  return <FileDocument key={`${file.path}:${file.revision}`} file={file} tab={tab} stale={stale} />
})

function FileDocument({
  tab,
  file,
  stale
}: {
  tab: WorkspaceFileTab
  file: FilePreview
  stale: boolean
}) {
  const { t } = useTranslation()
  const markdown = markdownPath.test(file.path)
  const [preview, setPreview] = useState(markdown && tab.line == null)
  useEffect(() => {
    if (tab.line != null) setPreview(false)
  }, [tab.line, tab.lineRequest])
  const [rendered, setRendered] = useState(file.content)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedRevision, setSavedRevision] = useState(file.revision)
  const busy = useRef(false)
  const dirty = useRef(false)
  const revision = useRef(file.revision)
  const id = toolTabId(tab)
  const session = useRef<FileEditorSession>({
    initial: file.content,
    text: () => file.content,
    change: () => {},
    save: () => {}
  })
  function markDirty(value: boolean) {
    if (dirty.current === value) return
    dirty.current = value
    useUiShellStore.getState().updateFileTab(id, { dirty: value })
  }
  async function save() {
    const daemon = useWorkspaceStore.getState().daemon
    if (!daemon || !dirty.current || busy.current || stale) return
    busy.current = true
    setSaving(true)
    setError('')
    const content = session.current.text()
    try {
      const params = new URLSearchParams({ path: file.path })
      if (tab.threadId) params.set('threadId', tab.threadId)
      const saved = await daemonFetch<Pick<FilePreview, 'revision'>>(
        daemon,
        `/api/projects/${encodeURIComponent(tab.projectId)}/files/preview?${params}`,
        { method: 'PUT', body: JSON.stringify({ revision: revision.current, content }) }
      )
      revision.current = saved.revision
      setSavedRevision(saved.revision)
      markDirty(session.current.text() !== content)
      if (tab.threadId) {
        void useGitReviewStore.getState().refreshStatus(tab.threadId, { force: true })
      }
    } catch (cause) {
      setError(
        String(cause).includes('Daemon 409')
          ? t('files.conflict')
          : `${t('files.saveFailed')} ${cause}`
      )
    } finally {
      busy.current = false
      setSaving(false)
    }
  }
  session.current.change = () => markDirty(true)
  session.current.save = () => void save()
  const action = t(preview ? 'files.source' : 'files.preview')
  return (
    <section className="flex h-full min-w-0 flex-col">
      <FileAddressBar workspace={tab} file={stale ? { ...file, workspacePath: null } : file}>
        {markdown && (
          <Button
            variant="ghost"
            size="icon-sm"
            title={action}
            aria-label={action}
            onClick={() => {
              if (!preview) setRendered(session.current.text())
              setPreview(!preview)
            }}
          >
            {preview ? <Code /> : <Eye />}
          </Button>
        )}
        {(!preview || tab.dirty) && (
          <Button
            variant="ghost"
            size="icon-sm"
            title={t('common.save')}
            aria-label={t('common.save')}
            disabled={!tab.dirty || saving || stale}
            onClick={() => void save()}
          >
            <Save />
          </Button>
        )}
      </FileAddressBar>
      {stale && (
        <p role="status" className="p-2 text-xs text-muted-foreground">
          {t(
            'files.workspaceChanged',
            'The workspace changed. Switch back before saving this draft.'
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="select-text p-2 text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        {preview ? (
          <FileMarkdown
            text={rendered}
            path={file.path}
            projectId={tab.projectId}
            threadId={tab.threadId}
          />
        ) : (
          <Suspense fallback={null}>
            <FileCodePreview
              projectId={tab.projectId}
              threadId={tab.threadId}
              file={file}
              blameRevision={savedRevision}
              line={tab.line}
              lineRequest={tab.lineRequest}
              session={session}
            />
          </Suspense>
        )}
      </div>
    </section>
  )
}
