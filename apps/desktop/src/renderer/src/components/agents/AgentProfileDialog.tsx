import { CreateAgentInputSchema, type EngineKind } from '@cowoo/shared'
import { useAgentProfile } from './use-agent-profile'
import { useTranslation } from 'react-i18next'
import { useId, useState } from 'react'
import { AgentDocumentTabs } from './AgentDocumentTabs'
import { AgentAvatarEditor } from './AgentAvatarEditor'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useUiShellStore } from '@/state/ui-shell-store'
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

function AgentProfileForm({ projectId, agentId }: { projectId: string; agentId?: string }) {
  const { t } = useTranslation()
  const formId = useId()
  const [nameTouched, setNameTouched] = useState(false)
  const [uploading, setUploading] = useState(false)
  const {
    original,
    archive,
    archiveError,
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
    topics,
    scope,
    setScope,
    ready,
    saving,
    error: profileError,
    close,
    save
  } = useAgentProfile(projectId, agentId)
  const error =
    archiveError === 'busy'
      ? t(
          'agent.archiveBusy',
          'Wait for the current turn to finish and resolve any pending handoffs before archiving.'
        )
      : archiveError
        ? t('agent.archiveError', 'Could not archive this agent.')
        : profileError
  const validName = CreateAgentInputSchema.shape.name.safeParse(name).success
  const showNameError = nameTouched && !validName
  const label = agentId
    ? t('agent.configureNamed', { name: original?.name ?? name })
    : t('agent.createTitle')
  return (
    <Dialog open onOpenChange={(open) => !open && !saving && !uploading && close()}>
      <DialogContent
        showClose={!saving && !uploading}
        className="flex max-h-[85vh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0"
      >
        <form
          noValidate
          className="flex min-h-0 flex-col"
          onSubmit={(e) => {
            e.preventDefault()
            if (!validName) {
              setNameTouched(true)
              document.getElementById(`${formId}-name`)?.focus()
              return
            }
            if (!uploading) void save(agentId ? '' : t('agent.welcomeMessage'))
          }}
        >
          <header className="shrink-0 border-b border-border px-4 py-4 pr-12">
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription className="sr-only">
              {agentId ? t('agent.inspectorSubtitle') : t('agent.createDescription')}
            </DialogDescription>
          </header>
          <fieldset
            disabled={!ready || saving || uploading}
            className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto p-4"
          >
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
            {agentId && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label={t('agent.engineLabel')}>
                    <Select
                      value={selectedEngine ?? ''}
                      onValueChange={(v) => {
                        setEngine(v as EngineKind)
                        setModel(null)
                      }}
                    >
                      <SelectTrigger
                        className="h-9 w-full min-w-0 [&>span:first-child]:truncate"
                        aria-label={t('agent.engineLabel')}
                      >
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
                    <ModelSelect
                      value={model}
                      catalog={catalog}
                      onChange={setModel}
                      align="end"
                      triggerClassName="min-w-0 [&>span:first-child]:truncate"
                    />
                  </FormField>
                </div>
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
                <AgentDocumentTabs
                  identity={identity}
                  setIdentity={setIdentity}
                  memory={memory}
                  setMemory={setMemory}
                  topics={topics}
                />
              </>
            )}
          </fieldset>
          {error && (
            <p role="alert" className="select-text px-4 text-xs text-destructive">
              {error}
            </p>
          )}
          <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-card p-3">
            {original && original.scope !== 'builtin' && original.archivedAt == null && (
              <Button
                type="button"
                variant="destructive"
                className="mr-auto bg-destructive/10 text-destructive hover:bg-destructive/15 focus-visible:ring-destructive/40"
                disabled={!ready || saving || uploading}
                onClick={() => {
                  if (window.confirm(t('agent.archiveConfirm', { name: original.name })))
                    void archive()
                }}
              >
                {t('agent.archive', 'Archive')}
              </Button>
            )}
            <Button type="button" variant="ghost" disabled={saving || uploading} onClick={close}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={!ready || saving || uploading || (Boolean(agentId) && !selectedEngine)}
            >
              {agentId ? t('common.save') : t('agent.createOnly')}
            </Button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function AgentProfileDialog() {
  const target = useUiShellStore((s) => s.agentEditor)
  return target ? (
    <AgentProfileForm
      key={`${target.projectId}/${target.agentId ?? 'new'}`}
      projectId={target.projectId}
      agentId={target.agentId}
    />
  ) : null
}
