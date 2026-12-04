import { maskMarkdownCode } from './markdown-code.js'
import { z } from 'zod'
import { parseSessionRefKey, SessionSourceKindSchema } from './session-reference-schema.js'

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
  z.object({
    kind: z.literal('session'),
    path: z.string().min(1),
    name: z.string().optional(),
    source: SessionSourceKindSchema.optional()
  }),
  z.object({ kind: z.enum(['file', 'folder']), path: z.string().min(1) })
])
export type WorkspaceMention = z.infer<typeof WorkspaceMentionSchema>

export function mentionName(mention: WorkspaceMention): string {
  const { kind, path } = mention
  if ((kind === 'skill' || kind === 'browser' || kind === 'session') && mention.name) {
    return mention.name
  }
  if (kind === 'browser') {
    const cleaned = path.replace(/^https?:\/\//, '').split(/[/?#]/, 1)[0]
    return cleaned || path
  }
  if (kind === 'session') {
    const parsed = parseSessionRefKey(path)
    return parsed ? parsed.sessionId : path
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
    (mention.kind === 'skill' || mention.kind === 'session') && mention.name
      ? `|${encodeURIComponent(mention.name)}`
      : ''
  return `@[${mention.kind}:${encodeURIComponent(mention.path)}${label}]`
}

export function* workspaceMentions(text: string) {
  for (const match of maskMarkdownCode(text).matchAll(
    /@\[(file|folder|skill|browser|session):([^\s|\]]+)(?:\|([^\s|\]]*))?(?:\|([^\s|\]]+))?\]/g
  )) {
    try {
      const path = decodeURIComponent(match[2]!)
      const kind = match[1] as WorkspaceMention['kind']
      let mention: WorkspaceMention
      if (kind === 'skill') {
        mention = match[3]
          ? { kind: 'skill', path, name: decodeURIComponent(match[3]) }
          : { kind: 'skill', path }
      } else if (kind === 'browser') {
        mention = {
          kind: 'browser',
          path,
          ...(match[3] ? { name: decodeURIComponent(match[3]) } : {}),
          ...(match[4] ? { tabId: decodeURIComponent(match[4]) } : {})
        }
      } else if (kind === 'session') {
        const parsed = parseSessionRefKey(path)
        mention = {
          kind: 'session',
          path,
          ...(match[3] ? { name: decodeURIComponent(match[3]) } : {}),
          ...(parsed ? { source: parsed.source } : {})
        }
      } else {
        mention = { kind, path }
      }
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
