import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  frequencies,
  readSchedule,
  writeSchedule,
  type Frequency
} from './automation-schedule-draft'

export function AutomationScheduleField({ initialValue }: { initialValue: string }) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const [draft, setDraft] = useState(() => readSchedule(initialValue))
  const [changed, setChanged] = useState(false)
  const expression = changed ? writeSchedule(draft) : initialValue
  const update = (patch: Partial<typeof draft>) => {
    setDraft({ ...draft, ...patch })
    setChanged(true)
  }
  const timed = ['daily', 'weekdays', 'weekly'].includes(draft.frequency)
  const days = new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
    weekday: 'long',
    timeZone: 'UTC'
  })
  return (
    <fieldset className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
      <legend className="px-1 text-[13px] font-medium">{t('automations.scheduleLabel')}</legend>
      <input type="hidden" name="schedule" value={expression} />
      <div className="flex flex-wrap items-end gap-2">
        <FormField label={t('automations.frequency')} htmlFor={id} className="min-w-32 flex-1">
          <Select
            value={draft.frequency}
            onValueChange={(v) =>
              update({ frequency: v as Frequency, ...(v === 'custom' && { custom: expression }) })
            }
          >
            <SelectTrigger id={id} className="min-w-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {frequencies.map((f) => (
                <SelectItem key={f} value={f}>
                  {t(`automationFrequency.${f}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        {draft.frequency === 'weekly' && (
          <FormField label={t('automations.day')} htmlFor={`${id}-day`} className="min-w-24 flex-1">
            <Select value={draft.weekday} onValueChange={(weekday) => update({ weekday })}>
              <SelectTrigger id={`${id}-day`} className="min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                  <SelectItem key={day} value={String(day)}>
                    {days.format(Date.UTC(2024, 0, 7 + day))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        )}
        {timed && (
          <FormField
            label={t('automations.localTime')}
            htmlFor={`${id}-time`}
            className="min-w-28 flex-1"
          >
            <Input
              id={`${id}-time`}
              type="time"
              required
              value={draft.time}
              className="h-7.5 tabular-nums"
              onChange={(e) => update({ time: e.target.value })}
            />
          </FormField>
        )}
      </div>
      {draft.frequency === 'custom' && (
        <div className="space-y-1">
          <Input
            aria-label={t('automationFrequency.custom')}
            aria-describedby={`${id}-hint`}
            required
            maxLength={100}
            value={draft.custom}
            onChange={(e) => update({ custom: e.target.value })}
            className="font-mono text-xs"
          />
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {t('automations.scheduleHint')}
          </p>
        </div>
      )}
    </fieldset>
  )
}
