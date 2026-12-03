import type { EditorView } from '@codemirror/view'
import type { Agent } from '@cowoo/shared'
import { memo, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLatestCallback } from '@/lib/use-latest-callback'
import { composerDraftKey, useComposerDraft, writeComposerDraft } from '@/state/composer-drafts'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'
import { ComposerActionBar } from './ComposerActionBar'
import { ComposerEditor } from './ComposerEditor'
import { ComposerImageStrip, ComposerStatusBanners } from './ComposerImageStrip'
import { ComposerQueueDock } from './ComposerQueueDock'
import { handleComposerKeyDown } from './composer-key-handler'
import { MentionPickerPopover } from './MentionPickerPopover'
import { useComposerAgentOptions } from './use-composer-agent-options'
import { useComposerImages } from './use-composer-images'
import { useComposerMentionPicker } from './use-composer-mention-picker'
import { useComposerSessionDrop } from './use-composer-session-drop'
import { useComposerSubmit } from './use-composer-submit'
import { useComposerTarget, useDefaultComposerAgent } from './use-composer-target'
import { useThreadAbort } from './use-escape-abort'

interface ThreadComposerProps {
  readonly projectId: string
  readonly directAgent?: Agent
  readonly threadId: string
}

export const ThreadComposer = memo(function ThreadComposer({
  projectId,
  threadId,
  directAgent
}: ThreadComposerProps) {
  const { t } = useTranslation()
  const editor = useRef<EditorView | null>(null)
  const roster = useWorkspaceStore((s) => s.agentsByProject[projectId] ?? EMPTY_AGENTS)
  const agents = useMemo(() => roster.filter((agent) => agent.archivedAt == null), [roster])
  const isSending = useThreadMessagesStore((s) => Boolean(s.sendingByThread[threadId]))
  const errorMessage = useThreadMessagesStore((s) => s.errorByThread[threadId] ?? null)

  const draftKey = composerDraftKey(projectId, threadId, directAgent?.id)
  const preferred = useDefaultComposerAgent(projectId, threadId, agents, directAgent)
  const draft = useComposerDraft(draftKey, preferred.mention)
  const [sendError, setSendError] = useState('')
  const { savingOptions, onChangeModel, onPermission } = useComposerAgentOptions(
    projectId,
    setSendError
  )
  const [fallbackAgentId, setFallbackAgentId] = useState<string | null>(null)
  const {
    images,
    addFiles,
    removeImage,
    clearImages,
    uploadAll,
    containerHandlers: imageHandlers
  } = useComposerImages(draftKey, setSendError)
  const mentionAgents = directAgent ? EMPTY_AGENTS : agents
  const {
    caretRef,
    activeMentionRange,
    pickerOpen,
    options,
    totalSessionsInProject,
    hasMoreSessionsHint,
    clampedIndex,
    syncMentionQuery,
    handleSelectMention,
    setActiveMentionIndex,
    setDismissedAtStart,
    resetMentionPicker
  } = useComposerMentionPicker({
    editor,
    agents,
    mentionAgents,
    projectId,
    threadId,
    draft,
    onSelectAgent: setFallbackAgentId
  })

  const { pickerAgents, activeTarget } = useComposerTarget(
    agents,
    directAgent,
    draft,
    fallbackAgentId ?? preferred.agent?.id ?? null
  )
  const { sessionDragOver, containerHandlers } = useComposerSessionDrop({
    editor,
    draft,
    threadId,
    disabled: isSending || !activeTarget,
    imageHandlers,
    onChange: (text) => writeComposerDraft(draftKey, text),
    onNotice: setSendError
  })

  const { isRunning, isAborting, escapeAbortArmed, handleAbort } = useThreadAbort({
    projectId,
    threadId,
    pickerOpen
  })

  const canSend =
    !isSending &&
    !savingOptions &&
    Boolean(activeTarget) &&
    ((Boolean(draft.trim()) && draft.trim() !== preferred.mention.trim()) || images.length > 0)
  // Keep submit identity stable across keystrokes so ComposerActionBar skips re-renders.
  const handleSubmit = useComposerSubmit({
    projectId,
    threadId,
    draftKey,
    draft,
    activeTarget,
    pickerAgents,
    images,
    canSend,
    uploadAll,
    clearImages,
    onResetPicker: resetMentionPicker,
    onSelectFallbackAgent: setFallbackAgentId,
    onError: setSendError
  })

  const handleKeyDownCapture = useLatestCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    handleComposerKeyDown({
      event,
      pickerOpen,
      options,
      clampedIndex,
      activeMentionStart: activeMentionRange?.start ?? null,
      setActiveMentionIndex,
      setDismissedAtStart,
      onSelectMention: handleSelectMention,
      onSubmit: handleSubmit
    })
    if (event.defaultPrevented) event.stopPropagation()
  })
  const handleHoverMention = useLatestCallback((index: number) => setActiveMentionIndex(index))
  const handleDraftChange = useLatestCallback((text: string) => {
    writeComposerDraft(draftKey, text)
    syncMentionQuery(text, caretRef.current, true)
  })
  const handleCaret = useLatestCallback((pos: number) => syncMentionQuery(draft, pos))

  const actionBarAgents = useMemo(
    () => (pickerAgents.length ? pickerAgents : activeTarget ? [activeTarget] : []),
    [pickerAgents, activeTarget]
  )
  const workspace = useMemo(
    () => ({ projectId, threadId: threadId || null }),
    [projectId, threadId]
  )

  return (
    <div className="shrink-0 pb-5 pt-2">
      <div className="thread-content-column relative">
        {pickerOpen && (
          <MentionPickerPopover
            workspace={workspace}
            options={options}
            activeIndex={clampedIndex}
            totalSessionsInProject={totalSessionsInProject}
            hasMoreSessionsHint={hasMoreSessionsHint}
            onSelect={handleSelectMention}
            onHover={handleHoverMention}
          />
        )}
        <ComposerStatusBanners
          escapeAbortArmed={escapeAbortArmed}
          error={sendError || errorMessage}
        />
        <ComposerQueueDock
          threadId={threadId}
          agents={agents}
          isDirectChat={Boolean(directAgent)}
        />
        <div
          {...containerHandlers}
          className={`rounded-[22px] border bg-card px-3 pt-3.5 pb-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition ${
            sessionDragOver
              ? 'border-dashed border-primary ring-2 ring-brand-soft'
              : 'border-border/65'
          }`}
        >
          {sessionDragOver && (
            <div className="mb-2 rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand-text">
              {t('externalSessions.dropToMention', 'Drop to @-mention this session')}
            </div>
          )}
          <ComposerImageStrip images={images} onRemove={removeImage} />
          <div onKeyDownCapture={handleKeyDownCapture}>
            <ComposerEditor
              key={draftKey}
              editor={editor}
              agents={agents}
              projectId={projectId}
              threadId={threadId}
              text={draft}
              disabled={isSending || !activeTarget}
              onChange={handleDraftChange}
              onCaret={handleCaret}
              hint={
                directAgent
                  ? t('agent.messageNamed', { name: directAgent.name })
                  : t('workspace.composerPlaceholder')
              }
            />
          </div>
          <ComposerActionBar
            draftKey={draftKey}
            pickerAgents={actionBarAgents}
            savingOptions={savingOptions}
            canSend={canSend}
            isRunning={isRunning}
            isAborting={isAborting}
            onPickImages={addFiles}
            onChangeModel={onChangeModel}
            onPermission={onPermission}
            onSend={handleSubmit}
            onAbort={handleAbort}
          />
        </div>
      </div>
    </div>
  )
})
