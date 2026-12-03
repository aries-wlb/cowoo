import { useTranslation } from 'react-i18next'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'

const SCHEDULE_PRESETS = [
  { labelKey: 'automations.preset15m', fallback: 'Every 15 min', cron: '*/15 * * * *' },
  { labelKey: 'automations.presetHourly', fallback: 'Hourly', cron: '0 * * * *' },
  { labelKey: 'automations.presetDaily9', fallback: 'Daily 09:00', cron: '0 9 * * *' },
  { labelKey: 'automations.presetWeekdays9', fallback: 'Weekdays 09:00', cron: '0 9 * * 1-5' },
  { labelKey: 'automations.presetWeeklyMon', fallback: 'Mon 09:00', cron: '0 9 * * 1' }
] as const

interface AutomationScheduleFieldProps {
  readonly value: string
  readonly onChange: (value: string) => void
}

export function AutomationScheduleField({ value, onChange }: AutomationScheduleFieldProps) {
  const { t } = useTranslation()

  return (
    <FormField label={t('automations.scheduleLabel', 'Schedule (5-field Cron)')}>
      <div className="space-y-2">
        <Input
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0 9 * * 1-5"
          className="font-mono text-xs"
        />
        <p className="text-[11px] text-muted-foreground">
          {t('automations.scheduleHint', 'Format: minute hour day month weekday')}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SCHEDULE_PRESETS.map((preset) => (
            <button
              key={preset.cron}
              type="button"
              onClick={() => onChange(preset.cron)}
              className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              {t(preset.labelKey, preset.fallback)}
            </button>
          ))}
        </div>
      </div>
    </FormField>
  )
}
