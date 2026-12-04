import {
  CreateAgentInputSchema,
  resolveUiLocale,
  type Agent,
  type CreateProjectResult,
  type EngineKind,
  type Thread
} from '@cowoo/shared'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EngineLabel } from '@/components/agents/EngineLabel'
import { Button } from '@/components/ui/button'
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { daemonFetch } from '@/lib/daemon-client'
import { useEngineSettingsStore } from '@/state/engine-settings-store'
import { useWorkspaceStore } from '@/state/workspace-store'

export function ProjectLeadSetup({
  created,
  onClose
}: {
  created: CreateProjectResult
  onClose(): void
}) {
  const { t, i18n } = useTranslation()
  const nameId = useId()
  const { project, manager, thread, hasContent } = created
  const engines = useEngineSettingsStore((state) => state.engines)
  const settings = useEngineSettingsStore((state) => state.engineSettings)
  const availableEngines = engines.filter(
    (item) => item.available && settings[item.engine]?.enabled
  )
  const [configuring, setConfiguring] = useState(false)
  const [name, setName] = useState(manager.name)
  const [engine, setEngine] = useState(manager.engine)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const selectedEngine =
    availableEngines.find((item) => item.engine === engine)?.engine ?? availableEngines[0]?.engine
  const validName = CreateAgentInputSchema.shape.name.safeParse(name).success

  async function finish() {
    if (saving || !validName || (hasContent && !selectedEngine)) return
    const workspace = useWorkspaceStore.getState()
    if (!workspace.daemon) return
    setSaving(true)
    setError('')
    try {
      const newEngine =
        selectedEngine && selectedEngine !== manager.engine ? selectedEngine : undefined
      if (name.trim() !== manager.name || newEngine) {
        const { agent } = await daemonFetch<{ agent: Agent }>(
          workspace.daemon,
          `/api/agents/${encodeURIComponent(manager.id)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              name: name.trim(),
              ...(newEngine && { engine: newEngine, model: null })
            })
          }
        )
        workspace.upsertAgent(agent)
      }
      const destination = hasContent
        ? (
            await daemonFetch<{ thread: Thread }>(
              workspace.daemon,
              `/api/projects/${encodeURIComponent(project.id)}/lead/familiarization`,
              {
                method: 'POST',
                body: JSON.stringify({ language: resolveUiLocale('system', i18n.resolvedLanguage) })
              }
            )
          ).thread
        : thread
      workspace.selectThread(project.id, destination.id)
      onClose()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
      setSaving(false)
    }
  }

  return (
    <DialogContent
      className="w-[calc(100%-2rem)] max-w-md"
      showClose={!saving}
      onEscapeKeyDown={(event) => {
        if (saving) event.preventDefault()
      }}
      onInteractOutside={(event) => {
        if (saving) event.preventDefault()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (configuring) void finish()
          else setConfiguring(true)
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {configuring
              ? t('project.setupLead', 'Set up Lead')
              : t('project.createdTitle', 'Project created')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'project.leadSetupHint',
              'Lead helps plan work, coordinate agents, and suggest a starter team for this project.'
            )}
          </DialogDescription>
        </DialogHeader>
        {configuring && (
          <fieldset disabled={saving} className="space-y-3">
            <FormField label={t('agent.nameLabel', 'Agent Name')} htmlFor={nameId}>
              <Input
                id={nameId}
                value={name}
                maxLength={40}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={!validName}
              />
              {!validName && <p className="text-xs text-destructive">{t('agent.nameFormat')}</p>}
            </FormField>
            <FormField label={t('agent.engineLabel', 'Coding Engine')}>
              <Select
                value={selectedEngine ?? ''}
                disabled={!availableEngines.length || saving}
                onValueChange={(value) => setEngine(value as EngineKind)}
              >
                <SelectTrigger
                  aria-label={t('agent.engineLabel', 'Coding Engine')}
                  className="w-full"
                >
                  <SelectValue
                    placeholder={t('agent.noEnabledEngine', 'No enabled CLI available')}
                  />
                </SelectTrigger>
                <SelectContent>
                  {availableEngines.map((item) => (
                    <SelectItem key={item.engine} value={item.engine}>
                      <EngineLabel engine={item.engine} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          </fieldset>
        )}
        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="ghost" disabled={saving} onClick={onClose}>
            {t('project.enterProject', 'Go to project')}
          </Button>
          <Button
            type="submit"
            disabled={saving || (configuring && (!validName || (hasContent && !selectedEngine)))}
          >
            {configuring
              ? hasContent
                ? t('project.startFamiliarization', 'Start project review')
                : t('project.openLeadChat', 'Open Lead chat')
              : t('project.setupLead', 'Set up Lead')}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
