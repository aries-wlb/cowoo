import type { EditorView } from '@codemirror/view'
import { ComposerEditor } from './ComposerEditor'
import type { Agent } from '@cowoo/shared'
import { memo, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLatestCallback } from '@/lib/use-latest-callback'
import { selectedReasoningByAgent } from '@/state/composer-reasoning'
import {
  composerDraftKey,
  useComposerDraft,
  writeComposerDraft,
  clearSentDraft
} from '@/state/composer-drafts'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'
import { useDefaultComposerAgent, useComposerTarget } from './use-composer-target'
import { useComposerImages } from './use-composer-images'
import { useThreadAbort } from './use-escape-abort'
import { useComposerAgentOptions } from './use-composer-agent-options'
import { ComposerActionBar } from './ComposerActionBar'
import { ComposerImageStrip, ComposerStatusBanners } from './ComposerImageStrip'
import { ComposerQueueDock } from './ComposerQueueDock'
import { handleComposerKeyDown } from './composer-key-handler'
import { MentionPickerPopover } from './MentionPickerPopover'
import { useComposerMentionPicker } from './use-composer-mention-picker'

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
  const opening = useRef(false)
  const [fallbackAgentId, setFallbackAgentId] = useState<string | null>(null)
  const { images, addFiles, removeImage, clearImages, uploadAll, containerHandlers } =
    useComposerImages(draftKey, setSendError)
  const mentionAgents = directAgent ? EMPTY_AGENTS : agents
  const {
    caretRef,
    activeMentionRange,
    pickerOpen,
    options,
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
  const handleSubmit = useLatestCallback(async () => {
    const trimmed = draft.trim()
    const daemon = useWorkspaceStore.getState().daemon
    if (!activeTarget || !daemon || opening.current || !canSend) return
    opening.current = true
    setSendError('')
    try {
      const id =
        threadId ||
        (await useWorkspaceStore.getState().ensureDirectThread(projectId, activeTarget.id)).id
      const uploaded = await uploadAll(daemon, id, images)
      resetMentionPicker()
      const recipients = pickerAgents.length > 0 ? pickerAgents : [activeTarget]
      const targetAgentIds = recipients.map((agent) => agent.id)
      await useThreadMessagesStore
        .getState()
        .sendMessage(
          daemon,
          id,
          activeTarget.id,
          trimmed,
          selectedReasoningByAgent(recipients, draftKey),
          uploaded,
          targetAgentIds
        )
      if (!useThreadMessagesStore.getState().errorByThread[id]) {
        setFallbackAgentId(null)
        clearSentDraft(draftKey, draft)
        clearImages()
      }
    } catch (error) {
      setSendError(error instanceof Error ? error.message : String(error))
    } finally {
      opening.current = false
    }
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
          className="rounded-[22px] border border-border/65 bg-card px-3 pt-3.5 pb-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]"
        >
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
