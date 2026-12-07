import { containsAgentMention, type DiffQuoteReference } from '@cowoo/shared'
import { useComposerDiffRefsStore } from '@/state/composer-diff-refs'
import { composerDraftKey, readComposerDraft, writeComposerDraft } from '@/state/composer-drafts'
import { useThreadMessagesStore } from '@/state/thread-messages-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import type { DiffRoutingOption } from './diff-selection-routing'

export function dispatchDiffQuoteToComposer(
  projectId: string,
  option: DiffRoutingOption,
  quote: DiffQuoteReference
): string {
  const workspace = useWorkspaceStore.getState()
  if (workspace.activeThreadId !== option.threadId) {
    workspace.selectThread(projectId, option.threadId)
  }
  const draftKey = composerDraftKey(
    projectId,
    option.threadId,
    option.isDirectThread ? option.agentId : undefined
  )
  useComposerDiffRefsStore.getState().addDiffRef(draftKey, quote)
  if (!option.isDirectThread) {
    const currentDraft = readComposerDraft(draftKey)
    if (!containsAgentMention(currentDraft, option.agentName)) {
      writeComposerDraft(draftKey, `@${option.agentName} ${currentDraft.trimStart()}`)
    }
  }
  useComposerDiffRefsStore.getState().requestComposerFocus(draftKey)
  return option.isDirectThread
    ? `@${option.agentName}`
    : `${option.threadTitle} · @${option.agentName}`
}

export async function dispatchDiffInlineQuestion(
  projectId: string,
  option: DiffRoutingOption,
  quote: DiffQuoteReference,
  question: string
): Promise<string | null> {
  const workspace = useWorkspaceStore.getState()
  const daemon = workspace.daemon
  if (!daemon) return null
  if (workspace.activeThreadId !== option.threadId) {
    workspace.selectThread(projectId, option.threadId)
  }
  const trimmed = question.trim()
  const content =
    !option.isDirectThread && !containsAgentMention(trimmed, option.agentName)
      ? `@${option.agentName} ${trimmed}`
      : trimmed
  const sent = await useThreadMessagesStore
    .getState()
    .sendMessage(
      daemon,
      option.threadId,
      option.agentId,
      content,
      undefined,
      [],
      [option.agentId],
      [quote]
    )
  if (!sent) return null
  useComposerDiffRefsStore.getState().jumpToMessage(option.threadId, sent.id)
  return sent.id
}
