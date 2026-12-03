import { Clock3 } from 'lucide-react'
import { RadioGroup } from 'radix-ui'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))

function TimeColumn({
  label,
  values,
  value,
  onChange
}: {
  label: string
  values: readonly string[]
  value: string
  onChange: (value: string) => void
}) {
  const group = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    group.current?.querySelector('[data-state="checked"]')?.scrollIntoView({ block: 'nearest' })
  }, [value])
  return (
    <div className="flex min-h-0 flex-col gap-1">
      <span className="text-center text-xs text-muted-foreground">{label}</span>
      <RadioGroup.Root
        ref={group}
        aria-label={label}
        orientation="vertical"
        value={value}
        onValueChange={onChange}
        className="min-h-0 overflow-y-auto overscroll-contain"
      >
        {values.map((option) => (
          <RadioGroup.Item
            key={option}
            value={option}
            className="block h-7 w-full rounded-md text-sm tabular-nums outline-none hover:bg-accent focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
          >
            {option}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  )
}

export function AutomationTimePicker({
  id,
  value,
  onChange
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation()
  const [hour, minute] = value.split(':')
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          aria-label={`${t('automations.localTime')} ${value}`}
          className="h-7.5 w-full justify-between rounded-lg px-2 tabular-nums"
        >
          {value}
          <Clock3 aria-hidden="true" className="size-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        aria-label={t('automations.localTime')}
        className="dropdown-max-height grid h-52 w-40 grid-cols-2 gap-2 p-2"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement)
            .querySelector<HTMLElement>('[data-state="checked"]')
            ?.focus({ preventScroll: true })
        }}
      >
        <TimeColumn
          label={t('automations.hour')}
          values={hours}
          value={hour!}
          onChange={(v) => onChange(`${v}:${minute}`)}
        />
        <TimeColumn
          label={t('automations.minute')}
          values={minutes}
          value={minute!}
          onChange={(v) => onChange(`${hour}:${v}`)}
        />
      </PopoverContent>
    </Popover>
  )
}
