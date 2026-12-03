import type { Agent } from '@cowoo/shared'
import { ChevronDown } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import { ModelPickerContent } from '@/components/agents/ModelPickerContent'
import { modelReasoningControl } from '@/components/agents/model-reasoning'
import { Button } from '@/components/ui/button'
import {
  composerReasoningModel,
  setComposerEffort,
  useComposerEfforts
} from '@/state/composer-reasoning'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import {
  MenuChoice,
  MenuSubmenu,
  menuSurfaceClass,
  PermissionMenu,
  type PermissionChange
} from './PermissionMenu'

type AgentModelChange = (agent: Agent, model: string | null) => void

function AgentSubmenu({
  agent,
  draftKey,
  onChange,
  onPermission
}: {
  agent: Agent
  draftKey: string
  onChange: AgentModelChange
  onPermission: PermissionChange
}) {
  const { t } = useTranslation()
  const catalog = useEngineSettingsStore((s) => s.modelCatalogs[agent.engine])
  const engineDefault = useEngineSettingsStore(
    (s) => s.engineSettings[agent.engine]?.defaultModel ?? null
  )
  const engineReasoning = useEngineSettingsStore(
    (s) => s.engineSettings[agent.engine]?.defaultReasoning
  )
  const defaultModel = engineDefault ?? catalog?.defaultModel
  const { model, key } = composerReasoningModel(agent, catalog, draftKey, engineDefault)
  const chosen = useComposerEfforts((s) => s[key])
  const effectiveCatalog = catalog
    ? { ...catalog, defaultModel: defaultModel ?? null }
    : engineDefault
      ? { engine: agent.engine, defaultModel: engineDefault, models: [] }
      : undefined
  const reasoning = modelReasoningControl(
    agent.engine,
    agent.model,
    effectiveCatalog,
    chosen && model ? { model: model.id, effort: chosen } : null,
    [agent.reasoning, engineReasoning],
    (value) => setComposerEffort(key, value?.effort)
  )
  return (
    <MenuSubmenu label={`@${agent.name}`}>
      <MenuSubmenu label={t('agent.modelLabel')} modelPicker>
        <ModelPickerContent
          value={agent.model}
          catalog={effectiveCatalog}
          reasoning={reasoning}
          menuMode
          onSelect={(value) => onChange(agent, value)}
        />
      </MenuSubmenu>
      <PermissionMenu nested agent={agent} onPermission={onPermission} />
      {reasoning && (
        <MenuSubmenu label={t('reasoning.title')}>
          <DropdownMenu.RadioGroup
            value={reasoning.value ?? reasoning.defaultValue ?? ''}
            onValueChange={(value) =>
              reasoning.onChange(value === reasoning.defaultValue ? undefined : value || undefined)
            }
          >
            {reasoning.levels.map((level) => (
              <MenuChoice
                key={level}
                value={level}
                label={t(`reasoning.${level}`, { defaultValue: level })}
              />
            ))}
          </DropdownMenu.RadioGroup>
        </MenuSubmenu>
      )}
    </MenuSubmenu>
  )
}

export function MentionedAgentModelMenu({
  agents,
  draftKey,
  onChange,
  onPermission
}: {
  agents: readonly Agent[]
  draftKey: string
  onChange: AgentModelChange
  onPermission: PermissionChange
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
          className={`${menuSurfaceClass} min-w-36`}
        >
          {agents.map((agent) => (
            <AgentSubmenu
              key={agent.id}
              agent={agent}
              onPermission={onPermission}
              draftKey={draftKey}
              onChange={onChange}
            />
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
