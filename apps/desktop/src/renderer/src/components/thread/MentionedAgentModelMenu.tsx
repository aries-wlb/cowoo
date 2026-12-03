import type { ReactNode } from 'react'
import {
  agentPermissionModes,
  defaultAgentPermission,
  type Agent,
  type AgentPermissionMode
} from '@cowoo/shared'
import { Check, ChevronDown, ChevronRight } from 'lucide-react'
import { PermissionOptionLabel } from './PermissionOptionLabel'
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
  'dropdown-max-height z-50 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-xl'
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

function Choice({ value, label }: { value: string; label: ReactNode }) {
  return (
    <DropdownMenu.RadioItem className={row} value={value}>
      <span className="truncate">{label}</span>
      <DropdownMenu.ItemIndicator>
        <Check className="size-3.5 text-brand-text" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  )
}

type PermissionChange = (agent: Agent, mode: AgentPermissionMode | null) => void

export function PermissionMenu({
  agent,
  onPermission,
  nested = false
}: {
  agent: Agent
  onPermission: PermissionChange
  nested?: boolean
}) {
  const { t } = useTranslation()
  const autoApprove = useEngineSettingsStore(
    (s) => s.engineSettings[agent.engine]?.autoApprove ?? true
  )
  const fallback = defaultAgentPermission(agent.engine, autoApprove)
  const choices = (
    <DropdownMenu.RadioGroup
      value={agent.permissionMode ?? ''}
      onValueChange={(value) =>
        onPermission(
          agent,
          agentPermissionModes(agent.engine).find((mode) => mode === value) ?? null
        )
      }
    >
      {(['', ...agentPermissionModes(agent.engine)] as const).map((mode) => {
        const label = mode
          ? t(`permissions.${mode}`)
          : `${t('reasoning.default')} · ${t(`permissions.${fallback}`)}`
        return (
          <Choice
            key={mode}
            value={mode}
            label={<PermissionOptionLabel mode={mode} label={label} />}
          />
        )
      })}
    </DropdownMenu.RadioGroup>
  )
  if (nested) return <Submenu label={t('permissions.title')}>{choices}</Submenu>
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`${agent.name} · ${t('permissions.title')} · ${t(`permissions.${agent.permissionMode ?? fallback}`)}`}
          className="gap-1 text-muted-foreground"
        >
          {t(`permissions.${agent.permissionMode ?? fallback}`)}
          <ChevronDown className="size-3" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="top" sideOffset={6} collisionPadding={8} className={surface}>
          {choices}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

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
      <PermissionMenu nested agent={agent} onPermission={onPermission} />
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
          className={`${surface} min-w-36`}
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
