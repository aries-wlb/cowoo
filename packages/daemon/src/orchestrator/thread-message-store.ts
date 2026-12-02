import { randomUUID } from 'node:crypto'
import type { Agent, Message, Project, TransportKind } from '@cowoo/shared'
import type { DatabaseSync } from 'node:sqlite'
import { rowToMessage, type MessageRow } from '../db/row-mappers.js'
import type { SessionHandle } from '../engines/engine-adapter-contract.js'
import { formatProjectRoster, type AgentMemoryStore } from '../memory/agent-memory-store.js'

export function createUserMessage(
  threadId: string,
  targetAgentId: string,
  content: string,
  now: number = Date.now()
): Message {
  return {
    id: randomUUID(),
    threadId,
    senderType: 'user',
    senderAgentId: null,
    targetAgentId,
    content,
    steps: [],
    status: 'done',
    usage: null,
    createdAt: now,
    completedAt: now
  }
}

export function createStreamingAgentMessage(
  threadId: string,
  agentId: string,
  createdAt: number = Date.now()
): Message {
  return {
    id: randomUUID(),
    threadId,
    senderType: 'agent',
    senderAgentId: agentId,
    targetAgentId: null,
    content: '',
    steps: [],
    status: 'streaming',
    usage: null,
    createdAt,
    completedAt: null
  }
}

export function listThreadMessagesFromDb(db: DatabaseSync, threadId: string): Message[] {
  const rows = db
    .prepare('SELECT * FROM messages WHERE thread_id = ? ORDER BY created_at ASC')
    .all(threadId) as unknown as MessageRow[]
  return rows.map(rowToMessage)
}

export function reconcileOrphanedStreamingMessages(db: DatabaseSync): void {
  db.prepare(
    `UPDATE messages
     SET status = 'aborted', completed_at = COALESCE(completed_at, ?)
     WHERE status = 'streaming'`
  ).run(Date.now())
}

export function insertMessageRow(db: DatabaseSync, message: Message): void {
  db.prepare(
    `INSERT INTO messages
      (id, thread_id, sender_type, sender_agent_id, target_agent_id, content, steps_json, status, usage_json, created_at, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    message.id,
    message.threadId,
    message.senderType,
    message.senderAgentId,
    message.targetAgentId,
    message.content,
    JSON.stringify(message.steps),
    message.status,
    message.usage ? JSON.stringify(message.usage) : null,
    message.createdAt,
    message.completedAt
  )
}

export function updateMessageRow(db: DatabaseSync, message: Message): void {
  db.prepare(
    `UPDATE messages
     SET content = ?, steps_json = ?, status = ?, usage_json = ?, completed_at = ?
     WHERE id = ?`
  ).run(
    message.content,
    JSON.stringify(message.steps),
    message.status,
    message.usage ? JSON.stringify(message.usage) : null,
    message.completedAt,
    message.id
  )
}

export function loadAgentSessionHandle(
  db: DatabaseSync,
  threadId: string,
  agent: Agent
): SessionHandle | undefined {
  const row = db
    .prepare(
      `SELECT transport, engine, native_session_id
       FROM thread_agent_sessions
       WHERE thread_id = ? AND agent_id = ?`
    )
    .get(threadId, agent.id) as
    | { transport: TransportKind; engine: Agent['engine']; native_session_id: string }
    | undefined
  if (!row || row.transport !== agent.transport || row.engine !== agent.engine) {
    return undefined
  }
  return {
    transport: row.transport,
    engine: row.engine,
    nativeSessionId: row.native_session_id
  }
}

export function saveAgentSessionHandle(
  db: DatabaseSync,
  threadId: string,
  agent: Agent,
  nativeSessionId: string
): void {
  db.prepare(
    `INSERT INTO thread_agent_sessions (thread_id, agent_id, transport, engine, native_session_id, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(thread_id, agent_id) DO UPDATE SET
       transport = excluded.transport,
       engine = excluded.engine,
       native_session_id = excluded.native_session_id,
       updated_at = excluded.updated_at`
  ).run(threadId, agent.id, agent.transport, agent.engine, nativeSessionId, Date.now())
}

export function buildAgentSystemContext(
  memoryStore: AgentMemoryStore,
  project: Project,
  agent: Agent,
  teammates: readonly Agent[],
  repoDirectoryNames: readonly string[],
  directChat = false
): string {
  const identity = memoryStore.readIdentity(agent).trim()
  const memoryIndex = memoryStore.readMemoryIndex(agent).trim()
  const repoList = repoDirectoryNames.map((name) => `- ./${name}`).join('\n')
  const roster = formatProjectRoster(teammates)

  const sections = [
    `You are @${agent.name} collaborating in Cowoo project "${project.name}".`,
    `Workspace top-level directories (search inside these explicitly):\n${repoList || '- (no repositories mounted)'}`,
    directChat ? 'This is a direct conversation with the user. Work on their request yourself. Handoffs are unavailable.' : `Project Roster (use Cowoo MCP handoff_to_agent to hand off work asynchronously):\n${roster}`
  ]
  if (identity) {
    sections.push(`Role Identity:\n${identity}`)
  }
  if (memoryIndex) {
    sections.push(`Memory Index (MEMORY.md):\n${memoryIndex}`)
  }
  return sections.join('\n\n')
}
