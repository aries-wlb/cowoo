import type { Automation, EngineKind, TurnReasoning } from '@cowoo/shared'

export const NO_PROJECT = '__none__'
export const DEFAULT_MODEL = '__default__'

export interface AutomationFormState {
  readonly name: string
  readonly prompt: string
  readonly projectId: string
  readonly chosenEngine: EngineKind | null
  readonly model: string
  readonly reasoning: TurnReasoning | null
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
    projectId: editing ? (editing.projectId ?? NO_PROJECT) : (activeProjectId ?? NO_PROJECT),
    chosenEngine: editing?.engine ?? null,
    model: editing?.model ?? DEFAULT_MODEL,
    reasoning: editing?.reasoning ?? null,
    saving: false,
    error: ''
  }
}
