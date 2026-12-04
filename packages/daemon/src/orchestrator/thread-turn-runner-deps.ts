import type { DaemonWsEvent } from '@cowoo/shared'
import type { DatabaseSync } from 'node:sqlite'
import type { ProjectRepository } from '../db/project-repository.js'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import type { CowooPaths } from '../paths/cowoo-paths.js'
import type { SessionContextService } from '../sessions/session-context-loader.js'
import type { BrowserStore } from '../settings/browser-store.js'
import type { EngineQuotaService } from '../engines/quota/engine-quota-service.js'
import type { EngineSettingsStore } from '../settings/engine-settings-store.js'
import type { DaemonLogWriter } from '../server/daemon-log.js'

export interface ThreadTurnRunnerDeps {
  readonly db: DatabaseSync
  readonly paths: CowooPaths
  readonly repository: ProjectRepository
  readonly memoryStore: AgentMemoryStore
  readonly engineSettingsStore?: EngineSettingsStore
  readonly engineQuotaService?: EngineQuotaService
  readonly browserStore?: BrowserStore
  readonly sessionContextService?: SessionContextService
  readonly onNativeSessionRecorded?: (nativeSessionId: string) => void
  readonly getDaemonUrl: () => string
  readonly daemonToken: string
  readonly log?: DaemonLogWriter
  readonly broadcast: (event: DaemonWsEvent) => void
}
