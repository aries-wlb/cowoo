import { CreateAgentInputSchema, type EngineKind } from '@cowoo/shared'
import { useAgentProfile } from './use-agent-profile'
import { useTranslation } from 'react-i18next'
import { useId, useState } from 'react'
import { AgentDocumentTabs } from './AgentDocumentTabs'
import { AgentAvatarEditor } from './AgentAvatarEditor'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ModelSelect } from './ModelSelect'

export function AgentProfilePanel({
  projectId,
  agentId,
  excerpt
}: {
  projectId: string
  agentId?: string
  excerpt?: string
}) {
  const { t } = useTranslation()
  const formId = useId()
  const [documentTab, setDocumentTab] = useState('identity')
  const [nameTouched, setNameTouched] = useState(false)
  const [uploading, setUploading] = useState(false)
  const {
    original,
    name,
    setName,
    avatar,
    setAvatar,
    selectedEngine,
    setEngine,
    options,
    model,
    setModel,
    catalog,
    identity,
    setIdentity,
    memory,
    setMemory,
    scope,
    setScope,
    ready,
    saving,
    error,
    baseline,
    close,
    save,
    appendExcerpt
  } = useAgentProfile(projectId, agentId, excerpt)
  const validName = CreateAgentInputSchema.shape.name.safeParse(name).success
  const showNameError = nameTouched && !validName
  const label = agentId
    ? t('agent.configureNamed', { name: original?.name ?? name })
    : t('agent.createTitle')
  return (
    <form
      noValidate
      className="flex min-h-full flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        if (!validName) {
          setNameTouched(true)
          document.getElementById(`${formId}-name`)?.focus()
          return
        }
        if (!uploading) void save()
      }}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-card px-4 py-2">
        <h2 className="truncate text-sm font-semibold">{label}</h2>
      </header>
      <fieldset disabled={!ready || saving || uploading} className="min-w-0 flex-1 space-y-3 p-4">
        <AgentAvatarEditor
          agent={{ id: agentId ?? '', scope: original?.scope ?? 'project', name }}
          avatar={avatar}
          onChange={setAvatar}
          onLoading={setUploading}
        />
        <FormField label={t('agent.nameLabel')} htmlFor={`${formId}-name`}>
          <Input
            id={`${formId}-name`}
            required
            maxLength={40}
            aria-invalid={showNameError}
            aria-describedby={showNameError ? `${formId}-name-error` : undefined}
            className="aria-invalid:border-destructive"
            onBlur={() => setNameTouched(true)}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {showNameError && (
            <p id={`${formId}-name-error`} className="text-xs text-destructive">
              {t('agent.nameFormat')}
            </p>
          )}
        </FormField>
        <FormField label={t('agent.engineLabel')}>
          <Select
            value={selectedEngine ?? ''}
            onValueChange={(v) => {
              setEngine(v as EngineKind)
              setModel(null)
            }}
          >
            <SelectTrigger aria-label={t('agent.engineLabel')}>
              <SelectValue placeholder={t('agent.noEnabledEngine')} />
            </SelectTrigger>
            <SelectContent>
              {options.map((e) => (
                <SelectItem key={e.engine} value={e.engine}>
                  {t(`engineNames.${e.engine}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label={t('agent.modelLabel')}>
          <ModelSelect value={model} catalog={catalog} onChange={setModel} />
        </FormField>
        <FormField label={t('agent.scopeSummary')} htmlFor={`${formId}-scope`}>
          <textarea
            rows={2}
            className="w-full resize-y rounded-md border border-input bg-muted/45 px-2.5 py-1.5 text-sm focus-visible:outline-ring"
            id={`${formId}-scope`}
            maxLength={160}
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          />
        </FormField>
        {excerpt && (
          <div className="space-y-2 rounded-lg bg-muted p-2">
            <blockquote className="line-clamp-3 select-text text-xs">{excerpt}</blockquote>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDocumentTab('identity')
                  appendExcerpt('identity')
                }}
              >
                {t('agent.addIdentity')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDocumentTab('memory')
                  appendExcerpt('memory')
                }}
              >
                {t('agent.addMemory')}
              </Button>
            </div>
          </div>
        )}
        <AgentDocumentTabs
          documentTab={documentTab}
          setDocumentTab={setDocumentTab}
          identity={identity}
          setIdentity={setIdentity}
          memory={memory}
          setMemory={setMemory}
          topics={baseline.current?.topics}
        />
      </fieldset>
      {error && (
        <p role="alert" className="select-text px-4 text-xs text-destructive">
          {error}
        </p>
      )}
      <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-card p-3">
        <Button type="button" variant="ghost" onClick={close}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" disabled={!ready || saving || uploading || !selectedEngine}>
          {agentId ? t('common.save') : t('agent.createOnly')}
        </Button>
      </footer>
    </form>
  )
}
