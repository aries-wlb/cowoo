import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import {
  buildAgentPairKey,
  type Agent,
  type EngineKind,
  type HandoffEvent,
  type TransportKind
} from '@cowoo/shared'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'
import {
  COWOO_MCP_TOOL_NAMES,
  DeleteMemoryToolInputSchema,
  HandoffToAgentToolInputSchema,
  ReadMemoryToolInputSchema,
  SetupThreadWorktreeToolInputSchema,
  UpdateIdentityToolInputSchema,
  WriteMemoryToolInputSchema
} from './cowoo-mcp-contract.js'
import {
  BASE_COWOO_MCP_TOOLS,
  WORKTREE_COWOO_MCP_TOOL,
  type CowooMcpToolDefinition
} from './cowoo-mcp-tool-catalog.js'

export type { CowooMcpToolDefinition } from './cowoo-mcp-tool-catalog.js'

export interface CowooMcpCallerContext {
  readonly projectId: string
  readonly threadId: string
  readonly agentId: string
  readonly sourceMessageId: string
}

export interface CowooMcpToolResult {
  readonly isError?: boolean
  readonly content: ReadonlyArray<{ readonly type: 'text'; readonly text: string }>
}

export interface CowooMcpExecutorDeps {
  readonly db: DatabaseSync
  readonly memoryStore: AgentMemoryStore
  readonly onHandoffQueued?: (handoff: HandoffEvent) => void
  readonly onIdentityUpdated?: (agentId: string, scopeSummary: string) => void
}

interface AgentRow {
  id: string
  scope: Agent['scope']
  project_id: string | null
  name: string
  scope_summary: string
  engine: EngineKind
  transport: TransportKind
  model: string | null
  config_json: string
  created_at: number
  updated_at: number
}

function loadAgentById(db: DatabaseSync, agentId: string): Agent | null {
  const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(agentId) as AgentRow | undefined
  if (!row) {
    return null
  }
  return {
    id: row.id,
    scope: row.scope,
    projectId: row.project_id,
    name: row.name,
    scopeSummary: row.scope_summary,
    engine: row.engine,
    transport: row.transport,
    model: row.model,
    config: JSON.parse(row.config_json) as Record<string, unknown>,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function findProjectAgentByName(db: DatabaseSync, projectId: string, rawName: string): Agent | null {
  const normalized = rawName.trim().replace(/^@+/, '').toLowerCase()
  const rows = db
    .prepare(
      `SELECT * FROM agents
       WHERE project_id = ?
          OR id IN (SELECT agent_id FROM project_global_agents WHERE project_id = ?)`
    )
    .all(projectId, projectId) as unknown as AgentRow[]

  const match = rows.find((row) => row.name.toLowerCase() === normalized)
  if (!match) {
    return null
  }
  return {
    id: match.id,
    scope: match.scope,
    projectId: match.project_id,
    name: match.name,
    scopeSummary: match.scope_summary,
    engine: match.engine,
    transport: match.transport,
    model: match.model,
    config: JSON.parse(match.config_json) as Record<string, unknown>,
    createdAt: match.created_at,
    updatedAt: match.updated_at
  }
}

function textResult(text: string, isError = false): CowooMcpToolResult {
  return {
    isError,
    content: [{ type: 'text', text }]
  }
}

export function listCowooMcpToolsForCaller(
  db: DatabaseSync,
  caller: CowooMcpCallerContext
): CowooMcpToolDefinition[] {
  const agent = loadAgentById(db, caller.agentId)
  if (agent?.scope === 'builtin') {
    return [...BASE_COWOO_MCP_TOOLS, WORKTREE_COWOO_MCP_TOOL]
  }
  return [...BASE_COWOO_MCP_TOOLS]
}

export function executeCowooMcpTool(
  deps: CowooMcpExecutorDeps,
  caller: CowooMcpCallerContext,
  toolName: string,
  rawArgs: unknown
): CowooMcpToolResult {
  const callerAgent = loadAgentById(deps.db, caller.agentId)
  if (!callerAgent) {
    return textResult(`Unknown caller agent: ${caller.agentId}`, true)
  }

  // Enforce project boundary for project/builtin agents.
  if (callerAgent.scope !== 'global' && callerAgent.projectId !== caller.projectId) {
    return textResult('Caller agent does not belong to the active project.', true)
  }

  try {
    switch (toolName) {
      case COWOO_MCP_TOOL_NAMES.updateIdentity: {
        const parsed = UpdateIdentityToolInputSchema.safeParse(rawArgs)
        if (!parsed.success) {
          return textResult(`Invalid arguments: ${parsed.error.message}`, true)
        }
        deps.memoryStore.writeIdentity(callerAgent, parsed.data.identity_md)
        deps.db
          .prepare('UPDATE agents SET scope_summary = ?, updated_at = ? WHERE id = ?')
          .run(parsed.data.scope_summary, Date.now(), callerAgent.id)
        deps.onIdentityUpdated?.(callerAgent.id, parsed.data.scope_summary)
        return textResult(
          `Identity updated for @${callerAgent.name}. Project Roster scope_summary is now: "${parsed.data.scope_summary}".`
        )
      }

      case COWOO_MCP_TOOL_NAMES.writeMemory: {
        const parsed = WriteMemoryToolInputSchema.safeParse(rawArgs)
        if (!parsed.success) {
          return textResult(`Invalid arguments: ${parsed.error.message}`, true)
        }
        const topic = parsed.data.topic.toLowerCase()
        if (topic === 'index' || topic === 'memory') {
          deps.memoryStore.writeMemoryIndex(callerAgent, parsed.data.content)
          return textResult(`Updated MEMORY.md index for @${callerAgent.name}.`)
        }
        deps.memoryStore.writeTopicMemory(callerAgent, topic, parsed.data.content)
        return textResult(`Saved memory topic "${topic}" for @${callerAgent.name}.`)
      }

      case COWOO_MCP_TOOL_NAMES.readMemory: {
        const parsed = ReadMemoryToolInputSchema.safeParse(rawArgs)
        if (!parsed.success) {
          return textResult(`Invalid arguments: ${parsed.error.message}`, true)
        }
        const topic = parsed.data.topic.toLowerCase()
        const content =
          topic === 'index' || topic === 'memory'
            ? deps.memoryStore.readMemoryIndex(callerAgent)
            : deps.memoryStore.readTopicMemory(callerAgent, topic)
        if (!content) {
          return textResult(`No memory found for topic "${topic}".`)
        }
        return textResult(content)
      }

      case COWOO_MCP_TOOL_NAMES.listMemories: {
        const hasIndex = deps.memoryStore.readMemoryIndex(callerAgent).length > 0
        const topics = deps.memoryStore.listTopics(callerAgent)
        return textResult(JSON.stringify({ hasIndex, topics }))
      }

      case COWOO_MCP_TOOL_NAMES.deleteMemory: {
        const parsed = DeleteMemoryToolInputSchema.safeParse(rawArgs)
        if (!parsed.success) {
          return textResult(`Invalid arguments: ${parsed.error.message}`, true)
        }
        const removed = deps.memoryStore.deleteTopicMemory(callerAgent, parsed.data.topic)
        return textResult(
          removed
            ? `Deleted memory topic "${parsed.data.topic}".`
            : `Memory topic "${parsed.data.topic}" did not exist.`
        )
      }

      case COWOO_MCP_TOOL_NAMES.handoffToAgent: {
        const parsed = HandoffToAgentToolInputSchema.safeParse(rawArgs)
        if (!parsed.success) {
          return textResult(`Invalid arguments: ${parsed.error.message}`, true)
        }
        const target = findProjectAgentByName(deps.db, caller.projectId, parsed.data.to)
        if (!target) {
          return textResult(`Target agent "${parsed.data.to}" was not found in this project.`, true)
        }
        if (target.id === callerAgent.id) {
          return textResult('Cannot hand off a task to yourself.', true)
        }

        const now = Date.now()
        const handoff: HandoffEvent = {
          id: randomUUID(),
          threadId: caller.threadId,
          sourceMessageId: caller.sourceMessageId,
          fromAgentId: callerAgent.id,
          toAgentId: target.id,
          pairKey: buildAgentPairKey(callerAgent.id, target.id),
          title: parsed.data.title,
          content: parsed.data.content,
          refs: parsed.data.refs,
          status: 'queued',
          createdAt: now
        }

        deps.db
          .prepare(
            `INSERT INTO handoff_events
              (id, thread_id, source_message_id, from_agent_id, to_agent_id, pair_key, title, content, refs_json, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            handoff.id,
            handoff.threadId,
            handoff.sourceMessageId,
            handoff.fromAgentId,
            handoff.toAgentId,
            handoff.pairKey,
            handoff.title,
            handoff.content,
            JSON.stringify(handoff.refs),
            handoff.status,
            handoff.createdAt
          )

        deps.onHandoffQueued?.(handoff)
        return textResult(
          `Handoff queued for @${target.name} ("${handoff.title}"). Finish your current turn cleanly; Cowoo will dispatch @${target.name} asynchronously.`
        )
      }

      case COWOO_MCP_TOOL_NAMES.setupThreadWorktree: {
        if (callerAgent.scope !== 'builtin') {
          return textResult('Only the built-in @Cowoo agent may provision thread worktrees.', true)
        }
        const parsed = SetupThreadWorktreeToolInputSchema.safeParse(rawArgs)
        if (!parsed.success) {
          return textResult(`Invalid arguments: ${parsed.error.message}`, true)
        }
        return textResult(
          `Worktree request validated for repos [${parsed.data.repos.join(', ')}] (git worktree execution lands in Stage C).`
        )
      }

      default:
        return textResult(`Unknown Cowoo MCP tool: ${toolName}`, true)
    }
  } catch (error) {
    return textResult(error instanceof Error ? error.message : String(error), true)
  }
}
