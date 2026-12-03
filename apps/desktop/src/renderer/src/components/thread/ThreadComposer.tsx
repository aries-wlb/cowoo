import type { EditorView } from '@codemirror/view'
import { ComposerEditor } from './ComposerEditor'
import { useMentionOptions } from './use-mention-options'
import type { Agent } from '@cowoo/shared'
import { memo, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLatestCallback } from '@/lib/use-latest-callback'
import { selectedTurnReasoning } from '@/state/composer-reasoning'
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
import { dispatchMentionSelection, handleComposerKeyDown } from './composer-key-handler'
import { detectActiveMentionQuery } from './composer-mention-parser'
import { MentionPickerPopover, type MentionOption } from './MentionPickerPopover'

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
  const [caret, setCaret] = useState(0)
  const [dismissedAtStart, setDismissedAtStart] = useState<number | null>(null)
  const [activeMentionIndex, setActiveMentionIndex] = useState(0)
  const [fallbackAgentId, setFallbackAgentId] = useState<string | null>(null)
  const { images, addFiles, removeImage, clearImages, uploadAll, containerHandlers } =
    useComposerImages(draftKey, setSendError)

  const activeMentionRange = useMemo(
    () => detectActiveMentionQuery(draft, caret, agents),
    [draft, caret, agents]
  )
  const isDismissed = activeMentionRange !== null && dismissedAtStart === activeMentionRange.start
  const pickerOpen = activeMentionRange !== null && !isDismissed

  const query = activeMentionRange?.query.toLowerCase() ?? ''
  const mentionAgents = directAgent ? EMPTY_AGENTS : agents
  const options = useMentionOptions(mentionAgents, projectId, threadId, query, pickerOpen)
  const clampedIndex = Math.max(0, Math.min(activeMentionIndex, options.length - 1))

  const { pickerAgents, activeTarget } = useComposerTarget(
    agents,
    directAgent,
    draft,
    fallbackAgentId ?? preferred.agent?.id ?? null
  )

  const handleSelectMention = useLatestCallback((option: MentionOption) => {
    const pickedAgentId = dispatchMentionSelection({
      view: editor.current,
      option,
      draft,
      range: activeMentionRange ?? { start: caret, end: caret },
      agents
    })
    if (pickedAgentId) setFallbackAgentId(pickedAgentId)
    setDismissedAtStart(null)
    setActiveMentionIndex(0)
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
      setCaret(0)
      setDismissedAtStart(null)
      const targetAgentIds =
        pickerAgents.length > 0 ? pickerAgents.map((agent) => agent.id) : [activeTarget.id]
      await useThreadMessagesStore
        .getState()
        .sendMessage(
          daemon,
          id,
          activeTarget.id,
          trimmed,
          pickerAgents.length <= 1 ? selectedTurnReasoning(activeTarget, draftKey) : undefined,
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

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) =>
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
            onHover={setActiveMentionIndex}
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
          <div
            onKeyDownCapture={(e) => {
              handleKeyDown(e)
              if (e.defaultPrevented) e.stopPropagation()
            }}
          >
            <ComposerEditor
              key={draftKey}
              editor={editor}
              agents={agents}
              projectId={projectId}
              threadId={threadId}
              text={draft}
              disabled={isSending || !activeTarget}
              onChange={(text) => {
                writeComposerDraft(draftKey, text)
                setActiveMentionIndex(0)
                setDismissedAtStart(null)
              }}
              onCaret={setCaret}
              hint={
                directAgent
                  ? t('agent.messageNamed', { name: directAgent.name })
                  : t('workspace.composerPlaceholder')
              }
            />
          </div>

          <ComposerActionBar
            draftKey={draftKey}
            pickerAgents={pickerAgents.length ? pickerAgents : activeTarget ? [activeTarget] : []}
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
