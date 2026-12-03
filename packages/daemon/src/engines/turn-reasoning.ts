import { TurnReasoningSchema, type EngineKind, type TurnReasoning } from '@cowoo/shared'
import { loadCodexModelCatalog } from './engine-model-catalog.js'

export class UnsupportedReasoningError extends Error {
  constructor() {
    super('The selected model no longer supports this reasoning effort.')
  }
}

export function resolveTurnModel(
  engine: EngineKind,
  model: string | null,
  ...preferences: (TurnReasoning | null | undefined)[]
): { model: string | null; effort?: string } {
  if (engine !== 'codex' || !preferences.some(Boolean)) return { model }

  const catalog = loadCodexModelCatalog()
  const effectiveModel = model ?? catalog.defaultModel
  const levels = catalog.models.find((option) => option.id === effectiveModel)?.reasoningLevels
  const reasoning = preferences.find(
    (preference) =>
      preference && preference.model === effectiveModel && levels?.includes(preference.effort)
  )
  return reasoning ? { model: reasoning.model, effort: reasoning.effort } : { model }
}

export function validateTurnReasoning(
  engine: EngineKind,
  model: string | null,
  preference: TurnReasoning | null | undefined
): void {
  if (preference && !resolveTurnModel(engine, model, preference).effort) {
    throw new UnsupportedReasoningError()
  }
}

export function readStoredReasoning(json: string | null): TurnReasoning | null {
  return json === null ? null : TurnReasoningSchema.parse(JSON.parse(json))
}
