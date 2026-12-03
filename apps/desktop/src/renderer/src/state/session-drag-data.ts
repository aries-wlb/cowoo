import {
  COWOO_SESSION_DRAG_MIME,
  SessionSourceKindSchema,
  type SessionSourceKind
} from '@cowoo/shared'
import type { DragEvent, PointerEvent as ReactPointerEvent } from 'react'

export interface SessionDragPayload {
  readonly source: SessionSourceKind
  readonly sessionId: string
  readonly title: string
}

interface DropTargetRegistration {
  readonly onHoverChange: (over: boolean) => void
  readonly onDrop: (payload: SessionDragPayload) => void
}

const DRAG_THRESHOLD_PX = 6
const DROP_ZONE_PADDING_PX = 8
let activeHtml5Payload: SessionDragPayload | null = null
const dropTargets = new Set<DropTargetRegistration>()

export function subscribeSessionDropTarget(target: DropTargetRegistration): () => void {
  dropTargets.add(target)
  return () => {
    dropTargets.delete(target)
  }
}

function createDragGhost(title: string): HTMLDivElement {
  const ghost = document.createElement('div')
  ghost.textContent = title
  ghost.style.position = 'fixed'
  ghost.style.top = '-999px'
  ghost.style.left = '-999px'
  ghost.style.pointerEvents = 'none'
  ghost.style.zIndex = '9999'
  ghost.style.maxWidth = '240px'
  ghost.style.overflow = 'hidden'
  ghost.style.textOverflow = 'ellipsis'
  ghost.style.whiteSpace = 'nowrap'
  ghost.style.padding = '5px 11px'
  ghost.style.borderRadius = '999px'
  ghost.style.fontSize = '12px'
  ghost.style.fontWeight = '600'
  ghost.style.background = 'var(--card, #1c1e26)'
  ghost.style.color = 'var(--foreground, #f5f7fa)'
  ghost.style.border = '1px solid var(--border, #353947)'
  ghost.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.24)'
  document.body.appendChild(ghost)
  return ghost
}

function isPointInsideDropZone(clientX: number, clientY: number): boolean {
  const zones = document.querySelectorAll<HTMLElement>('[data-cowoo-session-drop-zone="true"]')
  for (const zone of zones) {
    const rect = zone.getBoundingClientRect()
    if (
      rect.width > 0 &&
      rect.height > 0 &&
      clientX >= rect.left - DROP_ZONE_PADDING_PX &&
      clientX <= rect.right + DROP_ZONE_PADDING_PX &&
      clientY >= rect.top - DROP_ZONE_PADDING_PX &&
      clientY <= rect.bottom + DROP_ZONE_PADDING_PX
    ) {
      return true
    }
  }
  return false
}

function notifyHover(over: boolean): void {
  for (const target of dropTargets) target.onHoverChange(over)
}

/**
 * Starts a pointer-driven drag from a sidebar session/thread item to the composer drop zone.
 * Avoids macOS Electron HTML5 NSDraggingSession and CodeMirror drop-interception pitfalls.
 */
export function beginSessionPointerDrag(
  event: ReactPointerEvent<HTMLElement>,
  payload: SessionDragPayload,
  onDragStateChange: (dragging: boolean) => void
): void {
  if (event.button !== 0 || !event.isPrimary) return
  const startX = event.clientX
  const startY = event.clientY
  let active = false
  let overZone = false
  let ghost: HTMLDivElement | null = null
  const prevUserSelect = document.body.style.userSelect

  const cleanup = (didDrag: boolean) => {
    window.removeEventListener('pointermove', handleMove, true)
    window.removeEventListener('pointerup', handleUp, true)
    window.removeEventListener('pointercancel', handleCancel, true)
    window.removeEventListener('keydown', handleKeyDown, true)
    if (ghost) {
      ghost.remove()
      ghost = null
    }
    if (active) {
      document.body.style.userSelect = prevUserSelect
      notifyHover(false)
    }
    if (didDrag) {
      // Suppress the trailing synthetic click event immediately following pointerup.
      window.setTimeout(() => onDragStateChange(false), 60)
    } else {
      onDragStateChange(false)
    }
  }

  const handleMove = (moveEvent: PointerEvent) => {
    if (!active) {
      if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < DRAG_THRESHOLD_PX) {
        return
      }
      active = true
      onDragStateChange(true)
      document.body.style.userSelect = 'none'
      ghost = createDragGhost(payload.title)
    }
    if (ghost) {
      ghost.style.left = `${moveEvent.clientX + 12}px`
      ghost.style.top = `${moveEvent.clientY + 12}px`
    }
    const nextOver = isPointInsideDropZone(moveEvent.clientX, moveEvent.clientY)
    if (nextOver !== overZone) {
      overZone = nextOver
      notifyHover(nextOver)
    }
  }

  const handleUp = (upEvent: PointerEvent) => {
    const shouldDrop = active && isPointInsideDropZone(upEvent.clientX, upEvent.clientY)
    const didDrag = active
    cleanup(didDrag)
    if (shouldDrop) {
      for (const target of dropTargets) target.onDrop(payload)
    }
  }

  const handleCancel = () => cleanup(active)
  const handleKeyDown = (keyEvent: KeyboardEvent) => {
    if (keyEvent.key === 'Escape') cleanup(active)
  }

  window.addEventListener('pointermove', handleMove, true)
  window.addEventListener('pointerup', handleUp, true)
  window.addEventListener('pointercancel', handleCancel, true)
  window.addEventListener('keydown', handleKeyDown, true)
}

export function setSessionDragData(
  event: DragEvent<HTMLElement>,
  payload: SessionDragPayload
): void {
  activeHtml5Payload = payload
  event.dataTransfer.setData(COWOO_SESSION_DRAG_MIME, JSON.stringify(payload))
  event.dataTransfer.effectAllowed = 'copy'
}

export function clearSessionDragData(): void {
  activeHtml5Payload = null
}

export function hasSessionDragData(dataTransfer: DataTransfer | null): boolean {
  if (activeHtml5Payload) return true
  if (!dataTransfer) return false
  return Array.from(dataTransfer.types ?? []).includes(COWOO_SESSION_DRAG_MIME)
}

export function readSessionDragData(dataTransfer: DataTransfer | null): SessionDragPayload | null {
  const raw = dataTransfer?.getData(COWOO_SESSION_DRAG_MIME) ?? ''
  if (!raw) return activeHtml5Payload
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const source = SessionSourceKindSchema.safeParse(parsed['source'])
    const sessionId = typeof parsed['sessionId'] === 'string' ? parsed['sessionId'].trim() : ''
    const title = typeof parsed['title'] === 'string' ? parsed['title'].trim() : ''
    if (!source.success || !sessionId || !title) return activeHtml5Payload
    return { source: source.data, sessionId, title }
  } catch {
    return activeHtml5Payload
  }
}
