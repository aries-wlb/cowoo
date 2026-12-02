import type { KeyboardEvent } from 'react'
import type { MentionOption } from './MentionPickerPopover'

export interface ComposerKeyHandlerParams {
  readonly event: KeyboardEvent<HTMLDivElement>
  readonly pickerOpen: boolean
  readonly options: readonly MentionOption[]
  readonly clampedIndex: number
  readonly activeMentionStart: number | null
  setActiveMentionIndex(updater: (idx: number) => number): void
  setManualPickerOpen(open: boolean): void
  setDismissedAtStart(start: number | null): void
  onSelectMention(option: MentionOption): void
  onSubmit(): void
}

export function handleComposerKeyDown(params: ComposerKeyHandlerParams): void {
  const { event, pickerOpen, options, clampedIndex } = params
  if (event.nativeEvent.isComposing) return
  if (pickerOpen) {
    if (options.length && event.key === 'ArrowDown') {
      event.preventDefault()
      params.setActiveMentionIndex((idx) => (idx + 1) % options.length)
      return
    }
    if (options.length && event.key === 'ArrowUp') {
      event.preventDefault()
      params.setActiveMentionIndex((idx) => (idx - 1 + options.length) % options.length)
      return
    }
    if (options.length && !event.shiftKey && (event.key === 'Enter' || event.key === 'Tab')) {
      event.preventDefault()
      const picked = options[clampedIndex]
      if (picked) params.onSelectMention(picked)
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      params.setManualPickerOpen(false)
      if (params.activeMentionStart !== null) params.setDismissedAtStart(params.activeMentionStart)
      return
    }
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    params.onSubmit()
  }
}
