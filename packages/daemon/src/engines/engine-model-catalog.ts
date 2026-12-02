import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { mapEngineKinds } from '@cowoo/shared'
import type {
  Agent,
  TurnReasoning,
  EngineKind,
  EngineModelCatalog,
  EngineModelOption
} from '@cowoo/shared'

const execFileAsync = promisify(execFile)

function dedupeModels(options: readonly EngineModelOption[]): EngineModelOption[] {
  const seen = new Map<string, EngineModelOption>()
  for (const opt of options) {
    const id = opt.id.trim()
    if (!id) {
      continue
    }
    const existing = seen.get(id)
    if (!existing) {
      seen.set(id, {
        ...opt,
        id,
        label: opt.label.trim() || id,
        ...(opt.description ? { description: opt.description } : {}),
        ...(opt.contextWindow ? { contextWindow: opt.contextWindow } : {})
      })
      continue
    }
    // Enrich an earlier bare entry when a later source supplies label, description, or contextWindow.
    if (existing.label === id && opt.label.trim() && opt.label.trim() !== id) {
      existing.label = opt.label.trim()
    }
    if (!existing.description && opt.description) {
      existing.description = opt.description
    }
    if (opt.reasoningLevels) {
      existing.reasoningLevels = opt.reasoningLevels
      existing.defaultReasoning = opt.defaultReasoning
    }
    if (!existing.contextWindow && opt.contextWindow) {
      existing.contextWindow = opt.contextWindow
    }
  }
  return Array.from(seen.values())
}

function parsePositiveInt(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value)
  }
  if (typeof value === 'string') {
    const parsed = Number.parseInt(value.trim(), 10)
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed
    }
  }
  return undefined
}

export function parseClaudeSettingsModels(raw: Record<string, unknown>): EngineModelCatalog {
  const collected: EngineModelOption[] = []
  const env =
    typeof raw['env'] === 'object' && raw['env'] !== null
      ? (raw['env'] as Record<string, unknown>)
      : {}
  const maxContextTokens = parsePositiveInt(env['CLAUDE_CODE_MAX_CONTEXT_TOKENS'])

  const modelPicker =
    typeof raw['modelPicker'] === 'object' && raw['modelPicker'] !== null
      ? (raw['modelPicker'] as Record<string, unknown>)
      : null
  if (Array.isArray(modelPicker?.['options'])) {
    for (const item of modelPicker['options'] as Array<Record<string, unknown>>) {
      if (typeof item?.['model'] === 'string') {
        collected.push({
          id: item['model'],
          label: typeof item['label'] === 'string' ? item['label'] : item['model'],
          description: typeof item['description'] === 'string' ? item['description'] : undefined,
          contextWindow: parsePositiveInt(item['contextWindow']) ?? maxContextTokens
        })
      }
    }
  }

  if (Array.isArray(raw['availableModels'])) {
    for (const item of raw['availableModels']) {
      if (typeof item === 'string') {
        collected.push({ id: item, label: item, contextWindow: maxContextTokens })
      }
    }
  }

  if (typeof env['CLAUDE_CODE_MODEL_CAPABILITIES'] === 'string') {
    for (const entry of env['CLAUDE_CODE_MODEL_CAPABILITIES'].split(';')) {
      const id = entry.split('=')[0]?.trim()
      if (id) {
        collected.push({ id, label: id, contextWindow: maxContextTokens })
      }
    }
  }

  const aliasMap: Record<string, string | undefined> = {
    sonnet:
      typeof env['ANTHROPIC_DEFAULT_SONNET_MODEL'] === 'string'
        ? env['ANTHROPIC_DEFAULT_SONNET_MODEL']
        : undefined,
    opus:
      typeof env['ANTHROPIC_DEFAULT_OPUS_MODEL'] === 'string'
        ? env['ANTHROPIC_DEFAULT_OPUS_MODEL']
        : undefined,
    haiku:
      typeof env['ANTHROPIC_DEFAULT_HAIKU_MODEL'] === 'string'
        ? env['ANTHROPIC_DEFAULT_HAIKU_MODEL']
        : undefined
  }

  for (const val of Object.values(aliasMap)) {
    if (val) {
      collected.push({ id: val, label: val, contextWindow: maxContextTokens })
    }
  }

  const configured = typeof raw['model'] === 'string' ? raw['model'].trim() : null
  const resolvedDefault =
    configured && aliasMap[configured.toLowerCase()]
      ? aliasMap[configured.toLowerCase()]!
      : configured

  if (collected.length === 0) {
    collected.push(
      { id: 'sonnet', label: 'Claude Sonnet (Default)' },
      { id: 'opus', label: 'Claude Opus' },
      { id: 'haiku', label: 'Claude Haiku' }
    )
  }

  return {
    engine: 'claude',
    defaultModel: resolvedDefault,
    models: dedupeModels(collected)
  }
}

export function parseCodexConfigModels(
  configTomlText: string,
  readFile: (filePath: string) => string | null = (p) =>
    existsSync(p) ? readFileSync(p, 'utf8') : null
): EngineModelCatalog {
  const defaultMatch = configTomlText.match(/^\s*model\s*=\s*"([^"]+)"/m)
  const catalogMatch = configTomlText.match(/^\s*model_catalog_json\s*=\s*"([^"]+)"/m)
  const configuredEffort = configTomlText.match(/^model_reasoning_effort\s*=\s*"([^"]+)"/m)?.[1]
  const defaultModel = defaultMatch?.[1] ?? null
  const collected: EngineModelOption[] = []

  const rawCatalog = readFile(catalogMatch?.[1] ?? 'models_cache.json')
  if (rawCatalog) {
    try {
      const parsed = JSON.parse(rawCatalog) as { models?: Array<Record<string, unknown>> }
      for (const item of parsed.models ?? []) {
        if (item['visibility'] === 'hidden') {
          continue
        }
        const slug = typeof item['slug'] === 'string' ? item['slug'] : null
        if (!slug) {
          continue
        }
        const levels = Array.isArray(item.supported_reasoning_levels)
          ? item.supported_reasoning_levels.flatMap((level) =>
              typeof level?.effort === 'string' && level.effort ? [level.effort] : []
            )
          : []
        const preferred = levels.includes(configuredEffort)
          ? configuredEffort
          : item.default_reasoning_level
        collected.push({
          ...(levels.length
            ? {
                reasoningLevels: [...new Set<string>(levels)],
                defaultReasoning:
                  typeof preferred === 'string' && levels.includes(preferred)
                    ? preferred
                    : undefined
              }
            : {}),
          id: slug,
          label: typeof item['display_name'] === 'string' ? item['display_name'] : slug,
          description: typeof item['description'] === 'string' ? item['description'] : undefined,
          contextWindow: parsePositiveInt(item['context_window'])
        })
      }
    } catch {
      // Ignore malformed catalog JSON.
    }
  }

  if (defaultModel) {
    collected.unshift({ id: defaultModel, label: defaultModel })
  }

  return {
    engine: 'codex',
    defaultModel,
    models: dedupeModels(collected)
  }
}

export function parseAgyModelsOutput(stdout: string): EngineModelCatalog {
  const collected: EngineModelOption[] = []
  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || !trimmed.includes('\t')) {
      continue
    }
    const [id, label] = trimmed.split('\t')
    if (id && label) {
      collected.push({ id: id.trim(), label: label.trim() })
    }
  }
  return {
    engine: 'antigravity',
    defaultModel: collected[0]?.id ?? null,
    models: dedupeModels(collected)
  }
}

let agyCache: { fetchedAt: number; catalog: EngineModelCatalog } | null = null
const AGY_CACHE_TTL_MS = 60_000

async function loadAgyCatalog(): Promise<EngineModelCatalog> {
  if (agyCache && Date.now() - agyCache.fetchedAt < AGY_CACHE_TTL_MS) {
    return agyCache.catalog
  }
  try {
    const { stdout } = await execFileAsync('agy', ['models'], { timeout: 6_000 })
    const catalog = parseAgyModelsOutput(stdout)
    agyCache = { fetchedAt: Date.now(), catalog }
    return catalog
  } catch {
    return { engine: 'antigravity', defaultModel: null, models: [] }
  }
}

export function loadCodexModelCatalog(homeDir = homedir()): EngineModelCatalog {
  const dir = process.env.CODEX_HOME ?? join(homeDir, '.codex')
  try {
    const config = join(dir, 'config.toml')
    const configText = existsSync(config) ? readFileSync(config, 'utf8') : ''
    return parseCodexConfigModels(configText, (file) => {
      const target = resolve(dir, file)
      return existsSync(target) ? readFileSync(target, 'utf8') : null
    })
  } catch {
    return { engine: 'codex', defaultModel: null, models: [] }
  }
}

export async function loadAllEngineModelCatalogs(
  homeDir: string = homedir()
): Promise<Record<EngineKind, EngineModelCatalog>> {
  let claude: EngineModelCatalog = { engine: 'claude', defaultModel: null, models: [] }
  const claudeSettingsPath = join(homeDir, '.claude', 'settings.json')
  if (existsSync(claudeSettingsPath)) {
    try {
      claude = parseClaudeSettingsModels(
        JSON.parse(readFileSync(claudeSettingsPath, 'utf8')) as Record<string, unknown>
      )
    } catch {
      claude = parseClaudeSettingsModels({})
    }
  } else {
    claude = parseClaudeSettingsModels({})
  }

  const codex = loadCodexModelCatalog(homeDir)
  const antigravity = await loadAgyCatalog()

  return {
    ...mapEngineKinds((engine) => ({ engine, defaultModel: null, models: [] })),
    claude,
    codex,
    antigravity
  }
}

export function validateTurnReasoning(
  agent: Agent,
  engineDefault: string | null | undefined,
  preference: TurnReasoning
): void {
  if (agent.engine !== 'codex') {
    throw new Error('The selected model no longer supports this reasoning effort.')
  }
  const catalog = loadCodexModelCatalog()
  const model = agent.model ?? engineDefault ?? catalog.defaultModel
  const matched = catalog.models.find((item) => item.id === model)
  if (preference.model !== model || !matched?.reasoningLevels?.includes(preference.effort)) {
    throw new Error('The selected model no longer supports this reasoning effort.')
  }
}
