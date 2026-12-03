import { z } from 'zod'

export const TurnReasoningSchema = z.object({
  model: z.string().min(1).max(256),
  effort: z.string().min(1).max(64)
})
export type TurnReasoning = z.infer<typeof TurnReasoningSchema>
