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
  z.object({
    kind: z.literal('browser'),
    path: z.string().min(1),
    name: z.string().optional(),
    tabId: z.string().optional(),
    faviconUrl: z.string().nullable().optional()
  }),
  z.object({ kind: z.enum(['file', 'folder']), path: z.string().min(1) })
])
export type WorkspaceMention = z.infer<typeof WorkspaceMentionSchema>

export function mentionName(mention: WorkspaceMention): string {
  const { kind, path } = mention
  if ((kind === 'skill' || kind === 'browser') && mention.name) return mention.name
  if (kind === 'browser') {
    const cleaned = path.replace(/^https?:\/\//, '').split(/[/?#]/, 1)[0]
    return cleaned || path
  }
  const parts = path.split('/')
  return parts.at(kind === 'skill' ? -2 : -1) || path
}

export function mentionToken(mention: WorkspaceMention): string {
  if (mention.kind === 'browser') {
    const label = mention.name ? `|${encodeURIComponent(mention.name)}` : ''
    const tabPart = mention.tabId ? `|${encodeURIComponent(mention.tabId)}` : ''
    return `@[browser:${encodeURIComponent(mention.path)}${label || (tabPart ? '|' : '')}${tabPart}]`
  }
  const label =
    mention.kind === 'skill' && mention.name ? `|${encodeURIComponent(mention.name)}` : ''
  return `@[${mention.kind}:${encodeURIComponent(mention.path)}${label}]`
}

export function* workspaceMentions(text: string) {
  for (const match of text.matchAll(
    /@\[(file|folder|skill|browser):([^\s|\]]+)(?:\|([^\s|\]]*))?(?:\|([^\s|\]]+))?\]/g
  )) {
    try {
      const path = decodeURIComponent(match[2]!)
      const kind = match[1] as WorkspaceMention['kind']
      const mention: WorkspaceMention =
        kind === 'skill' && match[3]
          ? { kind: 'skill', path, name: decodeURIComponent(match[3]) }
          : kind === 'browser'
            ? {
                kind: 'browser',
                path,
                ...(match[3] ? { name: decodeURIComponent(match[3]) } : {}),
                ...(match[4] ? { tabId: decodeURIComponent(match[4]) } : {})
              }
            : { kind, path }
      yield {
        from: match.index,
        to: match.index + match[0].length,
        mention
      }
    } catch {
      // Leave malformed escapes in manually typed text untouched.
    }
  }
}
