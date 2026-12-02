import type { ReactNode } from 'react'
import type { Agent } from '@cowoo/shared'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  composerReasoningModel,
  setComposerEffort,
  useComposerEfforts
} from '@/state/composer-reasoning'
import { useEngineSettingsStore } from '@/state/engine-settings-store'

const surface =
  'z-50 max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-xl'
const row =
  'flex min-h-7 cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1 text-[13px] outline-none data-[highlighted]:bg-accent data-[state=open]:bg-accent'

type AgentModelChange = (agent: Agent, model: string | null) => void

function Submenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger className={row}>
        <span className="truncate">{label}</span>
        <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent
          sideOffset={4}
          collisionPadding={8}
          className={`${surface} min-w-36`}
        >
          {children}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  )
}

function Choice({ value, label }: { value: string; label: string }) {
  return (
    <DropdownMenu.RadioItem className={row} value={value}>
      <span className="truncate">{label}</span>
      <DropdownMenu.ItemIndicator>
        <Check className="size-3.5 text-brand-text" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  )
}

function AgentSubmenu({
  agent,
  draftKey,
  onChange
}: {
  agent: Agent
  draftKey: string
  onChange: AgentModelChange
}) {
  const { t } = useTranslation()
  const catalog = useEngineSettingsStore((s) => s.modelCatalogs[agent.engine])
  const engineDefault = useEngineSettingsStore((s) => s.engineSettings[agent.engine].defaultModel)
  const defaultModel = engineDefault ?? catalog?.defaultModel
  const { model, key } = composerReasoningModel(agent, catalog, draftKey, engineDefault)
  const effort = useComposerEfforts((s) => s[key])
  const levels = model?.reasoningLevels
  return (
    <Submenu label={`@${agent.name}`}>
      <Submenu label={t('agent.modelLabel')}>
        <DropdownMenu.RadioGroup
          value={agent.model ?? ''}
          onValueChange={(value) => onChange(agent, value || null)}
        >
          <Choice
            value=""
            label={
              defaultModel
                ? t('agent.defaultModelNamed', { model: defaultModel })
                : t('agent.defaultModel')
            }
          />
          {catalog?.models.map((option) => (
            <Choice key={option.id} value={option.id} label={option.label} />
          ))}
        </DropdownMenu.RadioGroup>
      </Submenu>
      {levels && levels.length > 0 && (
        <Submenu label={t('reasoning.title')}>
          <DropdownMenu.RadioGroup
            value={effort && levels.includes(effort) ? effort : ''}
            onValueChange={(value) => setComposerEffort(key, value || undefined)}
          >
            <Choice value="" label={t('reasoning.default')} />
            {levels.map((level) => (
              <Choice
                key={level}
                value={level}
                label={t(`reasoning.${level}`, { defaultValue: level })}
              />
            ))}
          </DropdownMenu.RadioGroup>
        </Submenu>
      )}
    </Submenu>
  )
}

export function MentionedAgentModelMenu({
  agents,
  draftKey,
  onChange
}: {
  agents: readonly Agent[]
  draftKey: string
  onChange: AgentModelChange
}) {
  const { t } = useTranslation()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
          {t('sidebar.agents')} ({agents.length})<ChevronDown className="size-3" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side="top"
          align="end"
          sideOffset={6}
          collisionPadding={8}
          className={`${surface} min-w-36`}
        >
          {agents.map((agent) => (
            <AgentSubmenu key={agent.id} agent={agent} draftKey={draftKey} onChange={onChange} />
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
