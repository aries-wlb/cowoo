import type { Agent } from '@cowoo/shared'
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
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
import { ComposerActionBar } from './ComposerActionBar'
import {
  detectActiveMentionQuery,
  findMentionedAgents,
  insertAgentMention
} from './composer-mention-parser'
import { MentionPickerPopover } from './MentionPickerPopover'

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
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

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
  const pickerOpen =
    !directAgent && (manualPickerOpen || (activeMentionRange !== null && !isDismissed))

  const filteredAgents = useMemo(() => {
    const query = activeMentionRange?.query.toLowerCase() ?? ''
    if (!query) {
      return agents
    }
    return agents.filter((agent) => agent.name.toLowerCase().includes(query))
  }, [agents, activeMentionRange])

  const clampedIndex =
    filteredAgents.length > 0 ? Math.min(activeMentionIndex, filteredAgents.length - 1) : 0

  const pickerAgents = useMemo(
    () => (directAgent ? [directAgent] : findMentionedAgents(draft, agents)),
    [directAgent, draft, agents]
  )
  const mentionedAgent = pickerAgents[0]
  const activeTarget = useMemo(
    () =>
      directAgent ??
      mentionedAgent ??
      agents.find((agent) => agent.id === fallbackAgentId) ??
      agents.find((agent) => agent.scope !== 'builtin') ??
      agents[0] ??
      null,
    [directAgent, mentionedAgent, fallbackAgentId, agents]
  )

  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el) {
      return
    }
    el.style.height = 'auto'
    el.style.height = `${Math.min(240, Math.max(48, el.scrollHeight))}px`
  }, [draft])

  const handleSelectMention = useLatestCallback((agent: Agent) => {
    const range = activeMentionRange ?? { start: caret, end: caret }
    const { nextText, nextCaret } = insertAgentMention(draft, agent.name, range, agents)
    writeComposerDraft(draftKey, nextText)
    setCaret(nextCaret)
    setFallbackAgentId(agent.id)
    setManualPickerOpen(false)
    setDismissedAtStart(null)
    setActiveMentionIndex(0)
    requestAnimationFrame(() => {
      const el = textareaRef.current
      if (el) {
        el.focus()
        el.setSelectionRange(nextCaret, nextCaret)
      }
    })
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

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) {
      return
    }
    if (pickerOpen && filteredAgents.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveMentionIndex((idx) => (idx + 1) % filteredAgents.length)
        return
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveMentionIndex((idx) => (idx - 1 + filteredAgents.length) % filteredAgents.length)
        return
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault()
        const picked = filteredAgents[clampedIndex]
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

  return (
    <div className="shrink-0 pb-5 pt-2">
      <div className="thread-content-column relative">
        {pickerOpen && (
          <MentionPickerPopover
            agents={filteredAgents}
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
          <textarea
            ref={textareaRef}
            rows={2}
            value={draft}
            disabled={isSending || !activeTarget}
            onChange={(event) => {
              writeComposerDraft(draftKey, event.target.value)
              setCaret(event.target.selectionStart ?? event.target.value.length)
              setActiveMentionIndex(0)
              setDismissedAtStart(null)
            }}
            onSelect={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
            onKeyDown={handleKeyDown}
            placeholder={
              directAgent
                ? t('agent.messageNamed', { name: directAgent.name })
                : t(
                    'workspace.composerPlaceholder',
                    'Type @ anywhere to mention an agent, or send a message...'
                  )
            }
            className="chat-content min-h-[48px] max-h-[240px] w-full resize-none bg-transparent px-1 py-0.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none disabled:opacity-50"
          />

          <ComposerActionBar
            draftKey={draftKey}
            threadId={threadId}
            activeTarget={activeTarget}
            pickerAgents={pickerAgents}
            catalog={activeTarget ? modelCatalogs[activeTarget.engine] : undefined}
            canSend={!isSending && Boolean(activeTarget) && Boolean(draft.trim())}
            onToggleMentionPicker={directAgent ? undefined : handleToggleMentionPicker}
            onChangeModel={handleChangeModel}
            onSend={handleSubmit}
          />
        </div>
      </div>
    </div>
  )
})
