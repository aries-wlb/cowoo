import { z } from 'zod'

export const ApprovalDecisionKindSchema = z.enum(['allow_once', 'allow_session', 'deny'])
export type ApprovalDecisionKind = z.infer<typeof ApprovalDecisionKindSchema>

export const ApprovalOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: ApprovalDecisionKindSchema
})
export type ApprovalOption = z.infer<typeof ApprovalOptionSchema>

export const AskUserOptionSchema = z.object({
  label: z.string().min(1),
  description: z.string().optional(),
  preview: z.string().optional()
})
export type AskUserOption = z.infer<typeof AskUserOptionSchema>

export const AskUserQuestionSchema = z.object({
  id: z.string().min(1),
  header: z.string().min(1),
  question: z.string().min(1),
  options: z.array(AskUserOptionSchema).default([]),
  multiSelect: z.boolean().default(false),
  allowOther: z.boolean().default(true),
  isSecret: z.boolean().default(false)
})
export type AskUserQuestion = z.infer<typeof AskUserQuestionSchema>

const InteractionBaseFields = {
  requestId: z.string().min(1),
  threadId: z.string().min(1),
  messageId: z.string().min(1),
  agentId: z.string().min(1),
  createdAt: z.number().int()
}

export const PendingApprovalInteractionSchema = z.object({
  ...InteractionBaseFields,
  kind: z.literal('approval'),
  title: z.string().min(1),
  action: z.string().min(1),
  detail: z.unknown().optional(),
  options: z.array(ApprovalOptionSchema).min(1)
})
export type PendingApprovalInteraction = z.infer<typeof PendingApprovalInteractionSchema>

export const PendingAskUserInteractionSchema = z.object({
  ...InteractionBaseFields,
  kind: z.literal('ask_user'),
  questions: z.array(AskUserQuestionSchema).min(1)
})
export type PendingAskUserInteraction = z.infer<typeof PendingAskUserInteractionSchema>

export const PendingInteractionSchema = z.discriminatedUnion('kind', [
  PendingApprovalInteractionSchema,
  PendingAskUserInteractionSchema
])
export type PendingInteraction = z.infer<typeof PendingInteractionSchema>

export const InteractionResponseInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('approval'),
    decision: ApprovalDecisionKindSchema,
    optionId: z.string().min(1).optional()
  }),
  z.object({
    kind: z.literal('ask_user'),
    cancelled: z.boolean().optional(),
    answers: z.record(z.string(), z.array(z.string())).default({})
  })
])
export type InteractionResponseInput = z.infer<typeof InteractionResponseInputSchema>
