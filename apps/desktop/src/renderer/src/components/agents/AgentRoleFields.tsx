import { useTranslation } from 'react-i18next'
import { Switch } from '@/components/ui/switch'
import { FormField } from '@/components/ui/form-field'

export function AgentRoleFields({
  formId,
  isManager,
  assignManager,
  setAssignManager,
  scope,
  setScope
}: {
  formId: string
  isManager: boolean
  assignManager: boolean
  setAssignManager: (value: boolean) => void
  scope: string
  setScope: (value: string) => void
}) {
  const { t } = useTranslation()
  return (
    <>
      <label className="flex items-center justify-between gap-3 text-[13px] font-medium">
        {t('agent.projectManager')}
        <Switch
          checked={isManager || assignManager}
          disabled={isManager}
          onCheckedChange={setAssignManager}
        />
      </label>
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
    </>
  )
}
