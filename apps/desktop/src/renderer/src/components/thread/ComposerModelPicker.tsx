import type { Agent, EngineModelCatalog } from '@cowoo/shared'
import { Slider } from 'radix-ui'
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ModelSelect } from '@/components/agents/ModelSelect'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { composerReasoningModel, useComposerEfforts } from '@/state/composer-reasoning'
import { useEngineSettingsStore } from '@/state/engine-settings-store'

export function ComposerModelPicker({
  agent,
  catalog,
  draftKey,
  onChange
}: {
  agent: Agent
  catalog?: EngineModelCatalog
  draftKey: string
  onChange(model: string | null): void
}) {
  const { t } = useTranslation()
  const engineDefault = useEngineSettingsStore((s) => s.engineSettings[agent.engine].defaultModel)
  const { model, key } = composerReasoningModel(agent, catalog, draftKey, engineDefault)
  const chosen = useComposerEfforts((s) => s[key])
  const levels = model?.reasoningLevels
  const effective = levels?.includes(chosen ?? '') ? chosen : model?.defaultReasoning
  const label = (level: string) => t(`reasoning.${level}`, { defaultValue: level })
  const select = (
    <ModelSelect
      value={agent.model}
      catalog={engineDefault && catalog ? { ...catalog, defaultModel: engineDefault } : catalog}
      align="end"
      onChange={onChange}
      triggerClassName="h-8 w-auto max-w-[260px] border-none bg-transparent px-2.5 text-[13px] font-medium text-muted-foreground shadow-none hover:bg-accent hover:text-foreground"
    />
  )
  if (!levels?.length || !model) return select
  const stops = model.defaultReasoning ? levels : [undefined, ...levels]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="max-w-60 gap-1.5 text-muted-foreground"
          aria-label={`${model.label} · ${t('reasoning.title')}`}
        >
          <span className="truncate">{model.label}</span>
          {effective && <span className="text-xs font-normal">{label(effective)}</span>}
          <ChevronDown className="size-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="w-72 space-y-3 p-3">
        {select}
        <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
          <span>{t('reasoning.title')}</span>
          <Button
            size="xs"
            variant="ghost"
            disabled={!chosen}
            onClick={() => useComposerEfforts.setState({ [key]: undefined })}
          >
            {t('reasoning.default')}
          </Button>
        </div>
        <Slider.Root
          min={0}
          max={stops.length - 1}
          step={1}
          value={[Math.max(0, stops.indexOf(effective))]}
          disabled={stops.length < 2}
          onValueChange={([index]) => useComposerEfforts.setState({ [key]: stops[index ?? 0] })}
          className="relative flex h-7 w-full touch-none select-none items-center rounded-full bg-muted px-3"
        >
          <Slider.Track className="relative h-full grow">
            <Slider.Range className="absolute inset-y-0 -left-3 rounded-l-full bg-primary" />
            <span aria-hidden="true" className="absolute inset-0 flex items-center justify-between">
              {stops.map((level) => (
                <span
                  key={level ?? 'default'}
                  className="size-1 rounded-full bg-muted-foreground/55"
                />
              ))}
            </span>
          </Slider.Track>
          <Slider.Thumb
            aria-label={t('reasoning.title')}
            aria-valuetext={effective ? label(effective) : t('reasoning.default')}
            className="block size-6 cursor-grab rounded-full border border-border bg-card shadow-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
          />
        </Slider.Root>
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{stops[0] ? label(stops[0]) : t('reasoning.default')}</span>
          <span className="font-medium text-foreground">
            {effective ? label(effective) : t('reasoning.default')}
          </span>
          <span>{label(levels[levels.length - 1]!)}</span>
        </div>
      </PopoverContent>
    </Popover>
  )
}
