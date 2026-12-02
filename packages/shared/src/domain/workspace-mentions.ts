import { z } from 'zod'

export const SkillCatalogEntrySchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  scope: z.enum(['user', 'workspace']),
  path: z.string().min(1),
  enabled: z.boolean().default(true)
})
export type SkillCatalogEntry = z.infer<typeof SkillCatalogEntrySchema>

export const SkillDocumentSchema = SkillCatalogEntrySchema.extend({
  content: z.string()
})
export type SkillDocument = z.infer<typeof SkillDocumentSchema>

export const UpdateSkillEnabledInputSchema = z.object({
  path: z.string().min(1),
  enabled: z.boolean()
})
export type UpdateSkillEnabledInput = z.infer<typeof UpdateSkillEnabledInputSchema>

export const WorkspaceMentionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('skill'),
    path: z.string().min(1),
    name: z.string().optional(),
    description: z.string().optional()
  }),
  z.object({ kind: z.enum(['file', 'folder']), path: z.string().min(1) })
])
export type WorkspaceMention = z.infer<typeof WorkspaceMentionSchema>

export function mentionName(mention: WorkspaceMention): string {
  const { kind, path } = mention
  if (kind === 'skill' && mention.name) return mention.name
  const parts = path.split('/')
  return parts.at(kind === 'skill' ? -2 : -1) || path
}

export function mentionToken(mention: WorkspaceMention): string {
  const label =
    mention.kind === 'skill' && mention.name ? `|${encodeURIComponent(mention.name)}` : ''
  return `@[${mention.kind}:${encodeURIComponent(mention.path)}${label}]`
}

export function* workspaceMentions(text: string) {
  for (const match of text.matchAll(/@\[(file|folder|skill):([^\s|\]]+)(?:\|([^\s|\]]+))?\]/g)) {
    try {
      const path = decodeURIComponent(match[2]!)
      yield {
        from: match.index,
        to: match.index + match[0].length,
        mention:
          match[1] === 'skill' && match[3]
            ? { kind: 'skill' as const, path, name: decodeURIComponent(match[3]) }
            : { kind: match[1] as WorkspaceMention['kind'], path }
      }
    } catch {
      // Leave malformed escapes in manually typed text untouched.
    }
  }
}
