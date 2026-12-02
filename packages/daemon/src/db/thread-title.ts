import type { DatabaseSync } from 'node:sqlite'

export function openingRequestForTitle(db: DatabaseSync, threadId: string, agentId: string) {
  const row = db
    .prepare(`SELECT m.content, m.target_agent_id FROM threads t JOIN messages m ON m.thread_id = t.id
    WHERE t.id = ? AND t.direct_agent_id IS NULL AND t.title_source IN ('pending', 'prompt') AND m.sender_type = 'user'
    ORDER BY m.created_at, m.rowid LIMIT 1`)
    .get(threadId)
  return row?.target_agent_id === agentId && typeof row.content === 'string' ? row.content : null
}
