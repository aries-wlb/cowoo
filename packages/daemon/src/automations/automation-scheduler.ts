import {
  defaultAgentPermission,
  engineDisplayName,
  enginePreset,
  type Automation,
  type AutomationRun,
  type DaemonWsEvent,
  type TransportKind
} from '@cowoo/shared'
import type { ProjectRepository } from '../db/project-repository.js'
import { AcpEngineAdapter } from '../engines/acp-engine-adapter.js'
import { ClaudeSdkAdapter } from '../engines/claude-sdk-adapter.js'
import { splitCliArgs } from '../engines/cli-arg-parser.js'
import { CodexAppServerAdapter } from '../engines/codex-app-server-adapter.js'
import { resolveTurnModel } from '../engines/turn-reasoning.js'
import type { AgentEngineAdapter } from '../engines/engine-adapter-contract.js'
import { projectWorkspaceDir, type CowooPaths } from '../paths/cowoo-paths.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import type { AutomationStore } from './automation-store.js'

const TICK_INTERVAL_MS = 15_000

export interface AutomationSchedulerDeps {
  readonly store: AutomationStore
  readonly repository: ProjectRepository
  readonly paths: CowooPaths
  readonly engineSettingsStore?: EngineSettingsStore
  readonly broadcast: (event: DaemonWsEvent) => void
  readonly adapters?: Record<TransportKind, AgentEngineAdapter>
}

export class AutomationScheduler {
  private readonly adapters: Record<TransportKind, AgentEngineAdapter>
  private readonly runningIds = new Set<string>()
  private readonly abortControllers = new Map<string, AbortController>()
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(private readonly deps: AutomationSchedulerDeps) {
    this.adapters = deps.adapters ?? {
      'claude-sdk': new ClaudeSdkAdapter(),
      'codex-app-server': new CodexAppServerAdapter(),
      acp: new AcpEngineAdapter()
    }
  }

  start(): void {
    if (this.timer) return
    this.timer = setInterval(() => {
      this.tick()
    }, TICK_INTERVAL_MS)
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
    for (const controller of this.abortControllers.values()) {
      controller.abort(new Error('Daemon shutting down'))
    }
    this.abortControllers.clear()
  }

  tick(now: number = Date.now()): void {
    const due = this.deps.store.listDue(now)
    for (const automation of due) {
      if (this.runningIds.has(automation.id)) continue
      const advanced = this.deps.store.advanceNextRun(automation.id, now)
      if (advanced) this.deps.broadcast({ kind: 'automation_updated', automation: advanced })
      void this.executeAutomation(advanced ?? automation)
    }
  }

  runNow(automationId: string): { readonly run: AutomationRun; readonly automation: Automation } {
    const automation = this.deps.store.get(automationId)
    if (!automation) throw new Error(`Automation not found: ${automationId}`)
    if (this.runningIds.has(automationId)) {
      throw new Error(`Automation "${automation.name}" is already running.`)
    }
    const started = this.deps.store.startRun(automation.id)
    this.deps.broadcast({ kind: 'automation_run_updated', run: started.run })
    this.deps.broadcast({ kind: 'automation_updated', automation: started.automation })
    void this.runWithStartedRecord(started.automation, started.run)
    return started
  }

  private async executeAutomation(automation: Automation): Promise<void> {
    if (this.runningIds.has(automation.id)) return
    const started = this.deps.store.startRun(automation.id)
    this.deps.broadcast({ kind: 'automation_run_updated', run: started.run })
    this.deps.broadcast({ kind: 'automation_updated', automation: started.automation })
    await this.runWithStartedRecord(started.automation, started.run)
  }

  private async runWithStartedRecord(automation: Automation, run: AutomationRun): Promise<void> {
    this.runningIds.add(automation.id)
    const controller = new AbortController()
    this.abortControllers.set(automation.id, controller)

    let output = ''
    let errorMessage: string | null = null

    try {
      const engineCli = this.deps.engineSettingsStore?.get(automation.engine)
      if (engineCli && !engineCli.enabled) {
        throw new Error(
          `Engine "${engineDisplayName(automation.engine)}" is disabled in Settings > Agent Engines.`
        )
      }

      const project = automation.projectId
        ? this.deps.repository.getProjectById(automation.projectId)
        : null
      const cwd = project
        ? projectWorkspaceDir(this.deps.paths, project.id)
        : this.deps.paths.rootDir
      const repoList =
        project && project.repos.length > 0
          ? `Workspace top-level directories:\n${project.repos.map((r) => `- ./${r.name}`).join('\n')}`
          : ''
      const systemContext = [
        `You are executing a scheduled Cowoo automation task named "${automation.name}".`,
        repoList,
        'Complete the instruction directly and return a concise summary of what you did or found.'
      ]
        .filter(Boolean)
        .join('\n\n')

      const transport = enginePreset(automation.engine).transport
      const adapter = this.adapters[transport]
      const extraEnv =
        engineCli && Object.keys(engineCli.env).length > 0 ? engineCli.env : undefined
      const extraArgs = engineCli?.extraArgs ? splitCliArgs(engineCli.extraArgs) : undefined

      for await (const event of adapter.runTurn({
        turnKey: `automation:${automation.id}:${run.id}`,
        engine: automation.engine,
        cwd,
        prompt: automation.prompt,
        systemContext,
        ...resolveTurnModel(
          automation.engine,
          automation.model ?? engineCli?.defaultModel ?? null,
          automation.reasoning,
          engineCli?.defaultReasoning
        ),
        executableOverride: engineCli?.executableOverride,
        extraArgs,
        env: extraEnv,
        permissionMode: defaultAgentPermission(automation.engine, engineCli?.autoApprove ?? true),
        signal: controller.signal
      })) {
        if (event.type === 'permission_request' || event.type === 'ask_user_request') {
          errorMessage = 'The automation requires human input to continue.'
          controller.abort(new Error(errorMessage))
          break
        }
        if (event.type === 'message_delta') {
          output += event.text
        } else if (event.type === 'error') {
          errorMessage = event.message
        }
      }
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : String(error)
    } finally {
      this.runningIds.delete(automation.id)
      this.abortControllers.delete(automation.id)
      const finished = this.deps.store.finishRun(run.id, automation.id, {
        status: errorMessage ? 'error' : 'done',
        output,
        errorMessage
      })
      this.deps.broadcast({ kind: 'automation_run_updated', run: finished.run })
      this.deps.broadcast({ kind: 'automation_updated', automation: finished.automation })
    }
  }
}
