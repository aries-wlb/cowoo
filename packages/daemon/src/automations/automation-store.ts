import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type {
  Automation,
  AutomationCreator,
  AutomationRun,
  AutomationRunStatus,
  CreateAutomationInput,
  EngineKind,
  UpdateAutomationInput
} from '@cowoo/shared'
import { readStoredReasoning, validateTurnReasoning } from '../engines/turn-reasoning.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import { computeNextCronRun, parseCronSchedule } from './cron-schedule.js'

interface AutomationRow {
  readonly id: string
  readonly project_id: string | null
  readonly name: string
  readonly prompt: string
  readonly engine: EngineKind
  readonly model: string | null
  readonly reasoning_json: string | null
  readonly schedule: string
  readonly enabled: number
  readonly last_run_at: number | null
  readonly last_run_status: AutomationRunStatus | null
  readonly last_run_summary: string | null
  readonly next_run_at: number | null
  readonly created_by: AutomationCreator
  readonly created_at: number
  readonly updated_at: number
}

interface AutomationRunRow {
  readonly id: string
  readonly automation_id: string
  readonly status: AutomationRunStatus
  readonly output: string
  readonly error_message: string | null
  readonly started_at: number
  readonly completed_at: number | null
}

function rowToAutomation(row: AutomationRow): Automation {
  return {
    id: row.id,
    projectId: row.project_id,
    name: row.name,
    prompt: row.prompt,
    engine: row.engine,
    model: row.model,
    reasoning: readStoredReasoning(row.reasoning_json),
    schedule: row.schedule,
    enabled: Boolean(row.enabled),
    lastRunAt: row.last_run_at,
    lastRunStatus: row.last_run_status,
    lastRunSummary: row.last_run_summary,
    nextRunAt: row.next_run_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function rowToRun(row: AutomationRunRow): AutomationRun {
  return {
    id: row.id,
    automationId: row.automation_id,
    status: row.status,
    output: row.output,
    errorMessage: row.error_message,
    startedAt: row.started_at,
    completedAt: row.completed_at
  }
}

export class AutomationStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly engineSettingsStore?: EngineSettingsStore
  ) {
    this.reconcileOrphanedRuns()
  }

  private reconcileOrphanedRuns(): void {
    const now = Date.now()
    this.db
      .prepare(
        `UPDATE automation_runs
         SET status = 'error', error_message = COALESCE(error_message, 'Interrupted by daemon restart.'), completed_at = COALESCE(completed_at, ?)
         WHERE status = 'running'`
      )
      .run(now)
    this.db
      .prepare(
        `UPDATE automations
         SET last_run_status = 'error', updated_at = ?
         WHERE last_run_status = 'running'`
      )
      .run(now)
  }

  list(projectId?: string): Automation[] {
    const rows = (projectId
      ? this.db
          .prepare('SELECT * FROM automations WHERE project_id = ? ORDER BY created_at DESC')
          .all(projectId)
      : this.db
          .prepare('SELECT * FROM automations ORDER BY created_at DESC')
          .all()) as unknown as AutomationRow[]
    return rows.map(rowToAutomation)
  }

  get(id: string): Automation | null {
    const row = this.db.prepare('SELECT * FROM automations WHERE id = ?').get(id) as
      | AutomationRow
      | undefined
    return row ? rowToAutomation(row) : null
  }

  create(input: CreateAutomationInput, now: number = Date.now()): Automation {
    parseCronSchedule(input.schedule)
    const id = randomUUID()
    const enabled = input.enabled ?? true
    const nextRunAt = enabled ? computeNextCronRun(input.schedule, now) : null
    const projectId = input.projectId ?? null
    const model = input.model ?? null
    if (input.reasoning) {
      validateTurnReasoning(
        input.engine,
        model ?? this.engineSettingsStore?.get(input.engine).defaultModel ?? null,
        input.reasoning
      )
    }
    const createdBy = input.createdBy ?? 'user'

    this.db
      .prepare(
        `INSERT INTO automations
          (id, project_id, name, prompt, engine, model, reasoning_json, schedule, enabled, next_run_at, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        projectId,
        input.name,
        input.prompt,
        input.engine,
        model,
        input.reasoning ? JSON.stringify(input.reasoning) : null,
        input.schedule,
        enabled ? 1 : 0,
        nextRunAt,
        createdBy,
        now,
        now
      )

    return this.get(id)!
  }

  update(id: string, patch: UpdateAutomationInput, now: number = Date.now()): Automation | null {
    const existing = this.get(id)
    if (!existing) return null

    const nextEngine = patch.engine ?? existing.engine
    const nextModel = patch.model !== undefined ? patch.model : existing.model
    const nextReasoning =
      patch.reasoning === undefined &&
      nextEngine === existing.engine &&
      nextModel === existing.model
        ? existing.reasoning
        : patch.reasoning
    if (patch.reasoning) {
      validateTurnReasoning(
        nextEngine,
        nextModel ?? this.engineSettingsStore?.get(nextEngine).defaultModel ?? null,
        patch.reasoning
      )
    }

    const nextSchedule = patch.schedule ?? existing.schedule
    parseCronSchedule(nextSchedule)
    const nextEnabled = patch.enabled ?? existing.enabled
    const scheduleOrEnableChanged =
      patch.schedule !== undefined || patch.enabled !== undefined || existing.nextRunAt === null
    const nextRunAt = nextEnabled
      ? scheduleOrEnableChanged
        ? computeNextCronRun(nextSchedule, now)
        : existing.nextRunAt
      : null

    this.db
      .prepare(
        `UPDATE automations
         SET project_id = ?, name = ?, prompt = ?, engine = ?, model = ?, reasoning_json = ?, schedule = ?, enabled = ?, next_run_at = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        patch.projectId !== undefined ? patch.projectId : existing.projectId,
        patch.name ?? existing.name,
        patch.prompt ?? existing.prompt,
        nextEngine,
        nextModel,
        nextReasoning ? JSON.stringify(nextReasoning) : null,
        nextSchedule,
        nextEnabled ? 1 : 0,
        nextRunAt,
        now,
        id
      )

    return this.get(id)
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM automations WHERE id = ?').run(id)
    return result.changes > 0
  }

  listDue(now: number = Date.now()): Automation[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM automations
         WHERE enabled = 1 AND next_run_at IS NOT NULL AND next_run_at <= ?
         ORDER BY next_run_at ASC`
      )
      .all(now) as unknown as AutomationRow[]
    return rows.map(rowToAutomation)
  }

  advanceNextRun(id: string, afterMs: number = Date.now()): Automation | null {
    const existing = this.get(id)
    if (!existing) return null
    const nextRunAt = existing.enabled ? computeNextCronRun(existing.schedule, afterMs) : null
    this.db
      .prepare('UPDATE automations SET next_run_at = ?, updated_at = ? WHERE id = ?')
      .run(nextRunAt, afterMs, id)
    return this.get(id)
  }

  startRun(
    automationId: string,
    now: number = Date.now()
  ): {
    readonly run: AutomationRun
    readonly automation: Automation
  } {
    const id = randomUUID()
    this.db
      .prepare(
        `INSERT INTO automation_runs (id, automation_id, status, output, error_message, started_at, completed_at)
         VALUES (?, ?, 'running', '', NULL, ?, NULL)`
      )
      .run(id, automationId, now)
    this.db
      .prepare(
        `UPDATE automations
         SET last_run_at = ?, last_run_status = 'running', updated_at = ?
         WHERE id = ?`
      )
      .run(now, now, automationId)

    const run = this.getRun(id)!
    const automation = this.get(automationId)!
    return { run, automation }
  }

  finishRun(
    runId: string,
    automationId: string,
    result: {
      readonly status: 'done' | 'error'
      readonly output: string
      readonly errorMessage?: string | null
    },
    now: number = Date.now()
  ): { readonly run: AutomationRun; readonly automation: Automation } {
    const summary = (result.errorMessage || result.output).trim().replace(/\s+/g, ' ').slice(0, 240)
    this.db
      .prepare(
        `UPDATE automation_runs
         SET status = ?, output = ?, error_message = ?, completed_at = ?
         WHERE id = ?`
      )
      .run(result.status, result.output, result.errorMessage ?? null, now, runId)
    this.db
      .prepare(
        `UPDATE automations
         SET last_run_status = ?, last_run_summary = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(result.status, summary || null, now, automationId)

    return {
      run: this.getRun(runId)!,
      automation: this.get(automationId)!
    }
  }

  getRun(runId: string): AutomationRun | null {
    const row = this.db.prepare('SELECT * FROM automation_runs WHERE id = ?').get(runId) as
      | AutomationRunRow
      | undefined
    return row ? rowToRun(row) : null
  }

  listRuns(automationId: string, limit = 20): AutomationRun[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM automation_runs
         WHERE automation_id = ?
         ORDER BY started_at DESC
         LIMIT ?`
      )
      .all(automationId, limit) as unknown as AutomationRunRow[]
    return rows.map(rowToRun)
  }
}
