import { formatBrowserDisplayHost, type PickedBrowserElement } from '@cowoo/shared'
import { appendComposerImageFiles } from '@/components/thread/use-composer-images'
import { composerDraftKey, readComposerDraft, writeComposerDraft } from '@/state/composer-drafts'
import { useWorkspaceStore } from '@/state/workspace-store'
import { formatPickedElementContext } from './picked-element-formatter'

function dataUrlToPngFile(dataUrl: string, fileName: string): File | null {
  const comma = dataUrl.indexOf(',')
  if (comma === -1) return null
  try {
    const binary = atob(dataUrl.slice(comma + 1))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new File([bytes], fileName, { type: 'image/png' })
  } catch {
    return null
  }
}

export function resolveActiveComposerDraftKey(): string | null {
  const state = useWorkspaceStore.getState()
  const projectId = state.activeProjectId
  if (!projectId) return null

  const activeThreadId = state.activeThreadId
  if (activeThreadId) {
    const thread = state.threadsByProject[projectId]?.find((item) => item.id === activeThreadId)
    return composerDraftKey(projectId, activeThreadId, thread?.directAgentId ?? undefined)
  }

  if (state.pendingDirectAgentId) {
    return composerDraftKey(projectId, '', state.pendingDirectAgentId)
  }

  return null
}

export function insertPickedElementIntoComposer(element: PickedBrowserElement): boolean {
  const draftKey = resolveActiveComposerDraftKey()
  if (!draftKey) return false

  const existing = readComposerDraft(draftKey).trimEnd()
  const block = formatPickedElementContext(element)
  const nextText = existing ? `${existing}\n\n${block}\n` : `${block}\n`
  writeComposerDraft(draftKey, nextText)

  if (element.screenshotDataUrl) {
    const host = formatBrowserDisplayHost(element.pageUrl).host.replace(/[^a-z0-9.-]/gi, '_')
    const file = dataUrlToPngFile(element.screenshotDataUrl, `element-${host}.png`)
    if (file) {
      appendComposerImageFiles(draftKey, [file])
    }
  }
  return true
}

export function insertScreenshotIntoComposer(dataUrl: string, pageUrl: string): boolean {
  const draftKey = resolveActiveComposerDraftKey()
  if (!draftKey) return false
  const host = formatBrowserDisplayHost(pageUrl).host.replace(/[^a-z0-9.-]/gi, '_')
  const file = dataUrlToPngFile(dataUrl, `screenshot-${host}.png`)
  if (!file) return false
  appendComposerImageFiles(draftKey, [file])
  return true
}
