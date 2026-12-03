import { basename } from 'node:path'
import type {
  Project,
  SessionMentionItem,
  SessionMentionsResponse,
  SessionSourceKind,
  SessionSummary
} from '@cowoo/shared'

const EMPTY_QUERY_MENTION_LIMIT = 5
const FILTERED_MENTION_LIMIT = 10
const CROSS_PROJECT_FALLBACK_THRESHOLD = 3

const SOURCE_ALIASES: Record<string, readonly SessionSourceKind[]> = {
  cowoo: ['cowoo'],
  codex: ['codex'],
  cursor: ['cursor'],
  agy: ['antigravity-ide', 'antigravity-cli'],
  antigravity: ['antigravity-ide', 'antigravity-cli'],
  claude: ['claude']
}

export function rankSessionMentions(params: {
  readonly combined: readonly SessionSummary[]
  readonly projectId: string
  readonly projects: readonly Project[]
  readonly rawQuery: string
  readonly referencedMap: ReadonlyMap<string, number>
  readonly ftsMatches: ReadonlySet<string>
}): SessionMentionsResponse {
  const { combined, projectId, projects, rawQuery, referencedMap, ftsMatches } = params
  const projectSessions = combined.filter((item) => item.projectId === projectId)

  if (!rawQuery) {
    const sorted = projectSessions.toSorted((a, b) => {
      const refA = referencedMap.get(a.sessionKey) ?? 0
      const refB = referencedMap.get(b.sessionKey) ?? 0
      if (refA > 0 && refB === 0) return -1
      if (refB > 0 && refA === 0) return 1
      if (refA > 0 && refB > 0) {
        return b.updatedAt - a.updatedAt || refB - refA
      }
      return b.updatedAt - a.updatedAt
    })
    const items: SessionMentionItem[] = sorted.slice(0, EMPTY_QUERY_MENTION_LIMIT).map((item) => ({
      ...item,
      referencedInThread: referencedMap.has(item.sessionKey),
      crossProject: false,
      workspaceLabel: null
    }))
    return { items, totalInProject: projectSessions.length }
  }

  const aliasSources = new Set<SessionSourceKind>()
  for (const [alias, sources] of Object.entries(SOURCE_ALIASES)) {
    if (alias.startsWith(rawQuery) || rawQuery === alias) {
      for (const source of sources) aliasSources.add(source)
    }
  }

  const scoreCandidate = (item: SessionSummary): number => {
    const titleLower = item.title.toLowerCase()
    const previewLower = item.preview.toLowerCase()
    const idLower = item.sessionId.toLowerCase()
    if (titleLower.startsWith(rawQuery)) return 100
    if (titleLower.includes(rawQuery)) return 80
    if (aliasSources.has(item.source)) return 75
    if (previewLower.includes(rawQuery) || ftsMatches.has(item.sessionKey)) return 50
    if (idLower.startsWith(rawQuery)) return 40
    return 0
  }

  const projectNameById = new Map(projects.map((project) => [project.id, project.name]))
  const rankList = (list: readonly SessionSummary[], crossProject: boolean): SessionMentionItem[] =>
    list
      .map((item) => ({ item, score: scoreCandidate(item) }))
      .filter((entry) => entry.score > 0)
      .toSorted((a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt)
      .map(({ item }) => ({
        ...item,
        referencedInThread: referencedMap.has(item.sessionKey),
        crossProject,
        workspaceLabel: crossProject
          ? ((item.projectId ? projectNameById.get(item.projectId) : undefined) ??
            (item.cwd ? basename(item.cwd) : null))
          : null
      }))

  const inProject = rankList(projectSessions, false).slice(0, FILTERED_MENTION_LIMIT)
  if (inProject.length >= CROSS_PROJECT_FALLBACK_THRESHOLD) {
    return { items: inProject, totalInProject: projectSessions.length }
  }

  const otherSessions = combined.filter((item) => item.projectId !== projectId)
  const remaining = FILTERED_MENTION_LIMIT - inProject.length
  const crossHits = rankList(otherSessions, true).slice(0, remaining)
  return {
    items: [...inProject, ...crossHits],
    totalInProject: projectSessions.length
  }
}
