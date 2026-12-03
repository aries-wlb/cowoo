import type { EngineModelCatalog } from '@cowoo/shared'

export interface ModelOption {
  readonly value: string | null
  readonly label: string
  readonly description?: string
}

export function modelOptions(
  value: string | null,
  catalog: EngineModelCatalog | undefined,
  defaultLabel: string
): ModelOption[] {
  const models = catalog?.models ?? []
  const options: ModelOption[] = []
  if (value && !models.some((model) => model.id === value)) {
    options.push({ value, label: value })
  }
  if (
    catalog?.defaultModel &&
    catalog.defaultModel !== value &&
    !models.some((model) => model.id === catalog.defaultModel)
  ) {
    options.push({ value: catalog.defaultModel, label: catalog.defaultModel })
  }
  const mapped = options.concat(
    models.map((model) => ({ value: model.id, label: model.label, description: model.description }))
  )
  return mapped.length > 0 ? mapped : [{ value: null, label: defaultLabel }]
}

export function filterModelOptions(options: readonly ModelOption[], query: string): ModelOption[] {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return options.filter((option) => {
    const text = [option.label, option.value, option.description].join(' ').toLocaleLowerCase()
    return terms.every((term) => text.includes(term))
  })
}
