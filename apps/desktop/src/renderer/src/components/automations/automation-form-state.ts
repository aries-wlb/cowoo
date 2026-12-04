import type { Automation } from '@cowoo/shared'

export interface AutomationFormState {
  readonly name: string
  readonly prompt: string
  readonly projectId: string
  readonly agentId: string
  readonly saving: boolean
  readonly error: string
}

export function initialAutomationForm(
  editing: Automation | null,
  activeProjectId: string | null
): AutomationFormState {
  return {
    name: editing?.name ?? '',
    prompt: editing?.prompt ?? '',
    projectId: (editing ? editing.projectId : activeProjectId) ?? '',
    agentId: editing?.agentId ?? '',
    saving: false,
    error: ''
  }
}
