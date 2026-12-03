import { z } from 'zod'

export const HandoffStatusSchema = z.enum(['queued', 'pending_confirm', 'dispatched', 'cancelled'])
export type HandoffStatus = z.infer<typeof HandoffStatusSchema>

export const HandoffEventSchema = z.object({
  id: z.string().min(1),
  threadId: z.string().min(1),
  sourceMessageId: z.string().min(1),
  fromAgentId: z.string().min(1),
  toAgentId: z.string().min(1),
  pairKey: z.string().min(1),
  title: z.string().min(1),
  content: z.string().min(1),
  refs: z.array(z.string()),
  status: HandoffStatusSchema,
  dispatchedAt: z.number().int().optional(),
  createdAt: z.number().int()
})
export type HandoffEvent = z.infer<typeof HandoffEventSchema>

export const CreateHandoffInputSchema = z.object({
  to: z.string().trim().min(1),
  title: z.string().trim().min(1).max(140),
  content: z.string().trim().min(1),
  refs: z.array(z.string().trim().min(1)).default([])
})
export type CreateHandoffInput = z.infer<typeof CreateHandoffInputSchema>

export interface HandoffRateLimitWindow {
  readonly label: string
  readonly windowMs: number
  readonly maxConsecutive: number
}

// Sliding-window consecutive handoff guard per unordered agent pair (A, B) since last human turn.
export const HANDOFF_RATE_LIMIT_WINDOWS: readonly HandoffRateLimitWindow[] = [
  { label: '1m', windowMs: 60_000, maxConsecutive: 4 },
  { label: '10m', windowMs: 10 * 60_000, maxConsecutive: 8 },
  { label: '1h', windowMs: 60 * 60_000, maxConsecutive: 16 }
] as const

export function buildAgentPairKey(agentA: string, agentB: string): string {
  return agentA <= agentB ? `${agentA}:${agentB}` : `${agentB}:${agentA}`
}
