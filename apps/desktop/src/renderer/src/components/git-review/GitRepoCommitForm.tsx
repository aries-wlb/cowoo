import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function GitRepoCommitForm({
  branch,
  stagedCount,
  disabled,
  onCommit
}: {
  readonly branch: string | null
  readonly stagedCount: number
  readonly disabled: boolean
  onCommit(message: string): Promise<boolean>
}) {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')
  const [committing, setCommitting] = useState(false)

  const submit = async () => {
    const trimmed = message.trim()
    if (!trimmed || stagedCount === 0 || committing || disabled) return
    setCommitting(true)
    try {
      const ok = await onCommit(trimmed)
      if (ok) setMessage('')
    } finally {
      setCommitting(false)
    }
  }

  return (
    <div className="space-y-1 px-0.5">
      <textarea
        rows={1}
        value={message}
        disabled={disabled || committing}
        placeholder={t('diff.commitPlaceholder', {
          branch: branch ?? 'HEAD',
          defaultValue: 'Message (⌘↵ to commit on "{{branch}}")'
        })}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault()
            void submit()
          }
        }}
        className="block field-sizing-content max-h-40 min-h-[26px] w-full resize-none overflow-y-auto rounded-md border border-border bg-background px-2 py-1 text-[11.5px] leading-4 text-foreground placeholder:text-muted-foreground outline-none focus:border-ring"
      />
      <Button
        size="xs"
        disabled={!message.trim() || stagedCount === 0 || disabled || committing}
        onClick={() => void submit()}
        className="h-6 w-full text-[11.5px]"
      >
        <Check className="size-3" />
        <span>
          {stagedCount > 0
            ? t('diff.commitButtonCount', {
                count: stagedCount,
                defaultValue: 'Commit ({{count}})'
              })
            : t('diff.commitButton', 'Commit')}
        </span>
      </Button>
    </div>
  )
}
