import type { ThemePreference } from '@cowoo/shared'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'

const modes = { system: 'themeSystem', light: 'themeLight', dark: 'themeDark' } as const

function SampleWindow({ dark = false, split = false }: { dark?: boolean; split?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute inset-0 grid place-items-center p-1.5',
        dark ? 'bg-neutral-800 text-neutral-400' : 'bg-neutral-100 text-neutral-400'
      )}
      style={split ? { clipPath: 'inset(0 0 0 50%)' } : undefined}
    >
      <span
        className={cn(
          'flex size-full overflow-hidden rounded-[6px] border',
          dark ? 'border-white/10 bg-neutral-900' : 'border-black/5 bg-white'
        )}
      >
        <span
          className={cn(
            'flex w-1/4 flex-col gap-1 p-1',
            dark ? 'bg-neutral-700' : 'bg-neutral-200'
          )}
        >
          <span className="h-1 w-1 rounded-full bg-current" />
          <span className="h-0.5 w-full rounded bg-current opacity-50" />
        </span>
        <span className="flex flex-1 flex-col gap-1 p-1.5">
          <span className="h-1 w-3/4 self-end rounded bg-primary" />
          <span className="h-0.5 w-2/3 rounded bg-current" />
          <span className="h-0.5 w-1/2 rounded bg-current" />
          <span className="mt-auto flex h-2 items-center justify-end rounded-full border border-current/40 px-0.5">
            <span className="size-1 rounded-full bg-primary" />
          </span>
        </span>
      </span>
    </span>
  )
}

export function ThemeModePicker({
  value,
  onChange
}: {
  value: ThemePreference
  onChange(value: ThemePreference): void
}) {
  const { t } = useTranslation()
  return (
    <div className="flex gap-2" role="group" aria-label={t('settings.themeLabel')}>
      {(Object.keys(modes) as ThemePreference[]).map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          onClick={() => onChange(mode)}
          className="group flex flex-col items-center gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span
            className={cn(
              'relative block h-12 w-16 overflow-hidden rounded-lg border transition sm:h-14 sm:w-20',
              value === mode
                ? 'border-primary ring-2 ring-primary'
                : 'border-input group-hover:border-ring/40'
            )}
          >
            <SampleWindow dark={mode === 'dark'} />
            {mode === 'system' && <SampleWindow dark split />}
          </span>
          <span
            className={cn(
              'text-xs',
              value === mode ? 'font-medium text-foreground' : 'text-muted-foreground'
            )}
          >
            {t(`settings.${modes[mode]}`)}
          </span>
        </button>
      ))}
    </div>
  )
}
