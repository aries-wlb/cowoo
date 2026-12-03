import type { Agent } from '@cowoo/shared'
import { RadioGroup } from 'radix-ui'
import { Check, ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ModelSelect } from '@/components/agents/ModelSelect'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  composerReasoningModel,
  setComposerEffort,
  useComposerEfforts
} from '@/state/composer-reasoning'
import { useEngineSettingsStore } from '@/state/engine-settings-store'

export function ComposerModelPicker({
  agent,
  draftKey,
  onChange
}: {
  agent: Agent
  draftKey: string
  onChange(agent: Agent, model: string | null): void
}) {
  const { t } = useTranslation()
  const catalog = useEngineSettingsStore((s) => s.modelCatalogs[agent.engine])
  const engineDefault = useEngineSettingsStore(
    (s) => s.engineSettings[agent.engine]?.defaultModel ?? null
  )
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
      onChange={(nextModel) => onChange(agent, nextModel)}
      triggerClassName={
        levels?.length
          ? 'h-8 w-full border-none bg-transparent px-2 text-[13px] shadow-none hover:bg-accent'
          : 'h-8 w-auto max-w-[260px] border-none bg-transparent px-2.5 text-[13px] font-medium text-muted-foreground shadow-none hover:bg-accent hover:text-foreground'
      }
    />
  )
  if (!levels?.length || !model) return select
  const selected = chosen && levels.includes(chosen) ? chosen : ''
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
      <PopoverContent
        side="top"
        align="end"
        collisionPadding={8}
        className="dropdown-max-height w-56 overflow-y-auto overscroll-contain p-1.5"
      >
        {select}
        <div className="mt-1 border-t border-border px-2 pt-2 pb-1 text-xs text-muted-foreground">
          {t('reasoning.title')}
        </div>
        <RadioGroup.Root
          aria-label={t('reasoning.title')}
          value={selected}
          onValueChange={(level) => setComposerEffort(key, level || undefined)}
        >
          {['', ...levels].map((level) => (
            <RadioGroup.Item
              key={level}
              value={level}
              className="flex min-h-7 w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-[13px] outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-1 focus-visible:ring-ring data-[state=checked]:font-medium"
            >
              <span>{level ? label(level) : t('reasoning.default')}</span>
              <RadioGroup.Indicator>
                <Check aria-hidden="true" className="size-3.5 text-brand-text" />
              </RadioGroup.Indicator>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </PopoverContent>
    </Popover>
  )
}
