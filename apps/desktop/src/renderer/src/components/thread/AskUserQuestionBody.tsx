import type { AskUserQuestion } from '@cowoo/shared'
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'

interface AskUserQuestionBodyProps {
  readonly question: AskUserQuestion
  readonly selected: readonly string[]
  readonly otherText: string
  readonly busy: boolean
  onToggleOption(label: string): void
  onOtherChange(value: string): void
}

export function AskUserQuestionBody({
  question,
  selected,
  otherText,
  busy,
  onToggleOption,
  onOtherChange
}: AskUserQuestionBodyProps) {
  const { t } = useTranslation()

  return (
    <div className="space-y-2">
      <div className="text-[13.5px] font-medium leading-snug text-foreground">
        {question.question}
      </div>

      {question.options.length > 0 && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {question.options.map((opt) => {
            const isSelected = selected.includes(opt.label)
            return (
              <button
                key={opt.label}
                type="button"
                disabled={busy}
                onClick={() => onToggleOption(opt.label)}
                className={cn(
                  'flex items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition',
                  isSelected
                    ? 'border-brand bg-brand-soft/60 text-foreground'
                    : 'border-border bg-background hover:bg-accent/60'
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex size-4 shrink-0 items-center justify-center border text-[10px]',
                    question.multiSelect ? 'rounded' : 'rounded-full',
                    isSelected ? 'border-brand bg-brand text-white' : 'border-muted-foreground/40'
                  )}
                >
                  {isSelected && <Check className="size-2.5" />}
                </span>
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-[12.5px] font-medium text-foreground">
                    {opt.label}
                  </span>
                  {opt.description && (
                    <span className="block text-[11.5px] leading-snug text-muted-foreground">
                      {opt.description}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {(question.allowOther || question.options.length === 0) && (
        <Input
          type={question.isSecret ? 'password' : 'text'}
          value={otherText}
          disabled={busy}
          onChange={(event) => onOtherChange(event.target.value)}
          placeholder={
            question.options.length > 0
              ? t('interaction.otherPlaceholder', 'Or type a custom answer...')
              : t('interaction.answerPlaceholder', 'Type your answer...')
          }
        />
      )}
    </div>
  )
}
