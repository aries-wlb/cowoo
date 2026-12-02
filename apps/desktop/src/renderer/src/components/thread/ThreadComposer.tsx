import type { EditorView } from '@codemirror/view'
import { ComposerEditor } from './ComposerEditor'
import { useMentionOptions } from './use-mention-options'
import { mentionToken, type Agent } from '@cowoo/shared'
import { memo, useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLatestCallback } from '@/lib/use-latest-callback'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { selectedTurnReasoning } from '@/state/composer-reasoning'
import {
  composerDraftKey,
  useComposerDraft,
  writeComposerDraft,
  clearSentDraft
} from '@/state/composer-drafts'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { EMPTY_AGENTS, useWorkspaceStore } from '@/state/workspace-store'
import { useComposerTarget } from './use-composer-target'
import { ComposerActionBar } from './ComposerActionBar'
import { detectActiveMentionQuery, insertAgentMention } from './composer-mention-parser'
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

  const agents = useWorkspaceStore((s) => s.agentsByProject[projectId] ?? EMPTY_AGENTS)
  const modelCatalogs = useEngineSettingsStore((s) => s.modelCatalogs)
  const updateAgentModel = useWorkspaceStore((s) => s.updateAgentModel)
  const isSending = useThreadMessagesStore((s) => Boolean(s.sendingByThread[threadId]))
  const errorMessage = useThreadMessagesStore((s) => s.errorByThread[threadId] ?? null)

  const draftKey = composerDraftKey(projectId, threadId, directAgent?.id)
  const draft = useComposerDraft(draftKey)
  const [sendError, setSendError] = useState('')
  const opening = useRef(false)
  const [caret, setCaret] = useState(0)
  const [manualPickerOpen, setManualPickerOpen] = useState(false)
  const [dismissedAtStart, setDismissedAtStart] = useState<number | null>(null)
  const [activeMentionIndex, setActiveMentionIndex] = useState(0)
  const [fallbackAgentId, setFallbackAgentId] = useState<string | null>(null)

  const activeMentionRange = useMemo(
    () => detectActiveMentionQuery(draft, caret, agents),
    [draft, caret, agents]
  )
  const isDismissed = activeMentionRange !== null && dismissedAtStart === activeMentionRange.start
  const pickerOpen = manualPickerOpen || (activeMentionRange !== null && !isDismissed)

  const query = activeMentionRange?.query.toLowerCase() ?? ''
  const options = useMentionOptions(agents, projectId, threadId, query, pickerOpen)
  const clampedIndex = Math.max(0, Math.min(activeMentionIndex, options.length - 1))

  const { pickerAgents, activeTarget } = useComposerTarget(
    agents,
    directAgent,
    draft,
    fallbackAgentId
  )

  const handleSelectMention = useLatestCallback((option: MentionOption) => {
    const range = activeMentionRange ?? { start: caret, end: caret }
    const selected = option.kind === 'agent' ? option.agent.name : mentionToken(option).slice(1)
    const { nextText, nextCaret } = insertAgentMention(draft, selected, range, agents)
    const view = editor.current
    if (!view) return
    const insertion = nextText.slice(range.start, nextCaret)
    view.dispatch({
      changes: { from: range.start, to: range.end, insert: insertion },
      selection: { anchor: nextCaret }
    })
    view.focus()
    if (option.kind === 'agent') setFallbackAgentId(option.agent.id)
    setManualPickerOpen(false)
    setDismissedAtStart(null)
    setActiveMentionIndex(0)
  })

  // Keep submit identity stable across keystrokes so ComposerActionBar skips re-renders.
  const handleSubmit = useLatestCallback(async () => {
    const trimmed = draft.trim()
    const daemon = useWorkspaceStore.getState().daemon
    if (!trimmed || !activeTarget || !daemon || isSending || opening.current) return
    opening.current = true
    setSendError('')
    try {
      const id =
        threadId ||
        (await useWorkspaceStore.getState().ensureDirectThread(projectId, activeTarget.id)).id
      setFallbackAgentId(activeTarget.id)
      setCaret(0)
      setManualPickerOpen(false)
      setDismissedAtStart(null)
      await useThreadMessagesStore
        .getState()
        .sendMessage(
          daemon,
          id,
          activeTarget.id,
          trimmed,
          selectedTurnReasoning(activeTarget, draftKey)
        )
      if (!useThreadMessagesStore.getState().errorByThread[id]) clearSentDraft(draftKey, draft)
    } catch (error) {
      setSendError(error instanceof Error ? error.message : String(error))
    } finally {
      opening.current = false
    }
  })

  const handleToggleMentionPicker = useCallback(() => {
    setManualPickerOpen((open) => !open)
  }, [])

  const handleChangeModel = useCallback(
    (agent: Agent, model: string | null) => {
      void updateAgentModel(agent.id, projectId, model).catch((error) => {
        setSendError(error instanceof Error ? error.message : String(error))
      })
    },
    [projectId, updateAgentModel]
  )

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) return
    if (pickerOpen) {
      if (options.length && event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveMentionIndex((idx) => (idx + 1) % options.length)
        return
      }
      if (options.length && event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveMentionIndex((idx) => (idx - 1 + options.length) % options.length)
        return
      }
      if (options.length && !event.shiftKey && (event.key === 'Enter' || event.key === 'Tab')) {
        event.preventDefault()
        const picked = options[clampedIndex]
        if (picked) {
          handleSelectMention(picked)
        }
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setManualPickerOpen(false)
        if (activeMentionRange) {
          setDismissedAtStart(activeMentionRange.start)
        }
        return
      }
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      handleSubmit()
    }
  }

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

        {(sendError || errorMessage) && (
          <div className="mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {sendError || errorMessage}
          </div>
        )}

        <div className="rounded-[22px] border border-border/65 bg-card px-4 pt-3.5 pb-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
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
            threadId={threadId}
            activeTarget={activeTarget}
            pickerAgents={pickerAgents}
            catalog={activeTarget ? modelCatalogs[activeTarget.engine] : undefined}
            canSend={!isSending && Boolean(activeTarget) && Boolean(draft.trim())}
            onToggleMentionPicker={handleToggleMentionPicker}
            onChangeModel={handleChangeModel}
            onSend={handleSubmit}
          />
        </div>
      </div>
    </div>
  )
})
