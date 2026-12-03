import { RadioGroup } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'

export interface ModelReasoning {
  readonly levels: readonly string[]
  readonly value?: string
  readonly defaultValue?: string
  onChange(level: string | undefined): void
}

export function ModelReasoningOptions({
  reasoning,
  disabled = false
}: {
  reasoning: ModelReasoning
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const selected =
    reasoning.value && reasoning.levels.includes(reasoning.value)
      ? reasoning.value
      : reasoning.defaultValue && reasoning.levels.includes(reasoning.defaultValue)
        ? reasoning.defaultValue
        : ''

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-2.5 py-1.5">
      <span className="shrink-0 text-xs text-muted-foreground">
        {t('reasoning.title', 'Thinking level')}
      </span>
      <RadioGroup.Root
        aria-label={t('reasoning.title', 'Thinking level')}
        value={selected}
        disabled={disabled}
        onValueChange={(value) =>
          reasoning.onChange(value === reasoning.defaultValue ? undefined : value || undefined)
        }
        className="flex min-w-0 items-center gap-0.5 overflow-x-auto"
      >
        {reasoning.levels.map((level) => (
          <RadioGroup.Item key={level} value={level} asChild>
            <Button
              variant="ghost"
              size="xs"
              className={cn(
                'h-6 shrink-0 rounded-md px-2 text-xs font-normal text-muted-foreground hover:text-foreground',
                'data-[state=checked]:bg-accent data-[state=checked]:font-medium data-[state=checked]:text-foreground'
              )}
            >
              {t(`reasoning.${level}`, { defaultValue: level })}
            </Button>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  )
}
