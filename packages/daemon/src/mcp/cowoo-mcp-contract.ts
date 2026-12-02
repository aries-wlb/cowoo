import { CreateHandoffInputSchema } from '@cowoo/shared'
import { z } from 'zod'

export const UpdateIdentityToolInputSchema = z.object({
  scope_summary: z.string().trim().min(1).max(160),
  identity_md: z.string().trim().min(1)
})

export const WriteMemoryToolInputSchema = z.object({
  topic: z.string().trim().min(1).max(64),
  content: z.string().trim().min(1)
})

export const ReadMemoryToolInputSchema = z.object({
  topic: z.string().trim().min(1).max(64)
})

export const DeleteMemoryToolInputSchema = z.object({
  topic: z.string().trim().min(1).max(64)
})

export const SetupThreadWorktreeToolInputSchema = z.object({
  repos: z.array(z.string().trim().min(1)).min(1),
  branch_name: z.string().trim().min(1).max(120).optional()
})

export const HandoffToAgentToolInputSchema = CreateHandoffInputSchema

export const SetThreadTitleInputSchema = z.object({ title: z.string().trim().min(1).max(120) })

export const COWOO_MCP_TOOL_NAMES = {
  setThreadTitle: 'set_thread_title',
  updateIdentity: 'update_identity',
  writeMemory: 'write_memory',
  readMemory: 'read_memory',
  listMemories: 'list_memories',
  deleteMemory: 'delete_memory',
  handoffToAgent: 'handoff_to_agent',
  createAgent: 'create_agent',
  setupThreadWorktree: 'setup_thread_worktree'
} as const
