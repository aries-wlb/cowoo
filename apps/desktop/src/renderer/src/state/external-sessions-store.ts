import { create } from 'zustand'
import { useUiShellStore } from './ui-shell-store'
import {
  enqueueExternalSessionSettingsRequest,
  fetchExternalSessionSettings,
  fetchExternalTranscript,
  fetchProjectExternalSessions,
  patchExternalSessionSettings,
  readBoolRecord,
  setExternalSessionWatch,
  writeBoolRecord,
  type ActiveExternalSession,
  type ExternalSessionsState
} from './external-sessions-client'

export type { ActiveExternalSession }

const SECTION_STORAGE_KEY = 'cowoo.sidebar.externalSessionsExpanded'
const GROUP_STORAGE_KEY = 'cowoo.sidebar.externalSessionGroupsExpanded'
let policyRevision = 0

export const useExternalSessionsStore = create<ExternalSessionsState>((set, get) => ({
  byProject: {},
  loadingByProject: {},
  sectionExpandedByProject: readBoolRecord(SECTION_STORAGE_KEY),
  groupExpandedByKey: readBoolRecord(GROUP_STORAGE_KEY),
  activeExternalSession: null,
  transcript: null,
  transcriptLoading: false,
  loadingOlder: false,
  transcriptError: null,
  hasUnseenUpdate: false,
  settingsResponse: null,
  settingsScanStatus: 'idle',
  pendingAccessPolicy: null,
  settingsSaveFailed: false,

  toggleSectionExpanded(projectId) {
    const nextVal = !(get().sectionExpandedByProject[projectId] ?? false)
    const next = { ...get().sectionExpandedByProject, [projectId]: nextVal }
    writeBoolRecord(SECTION_STORAGE_KEY, next)
    set({ sectionExpandedByProject: next })
    return nextVal
  },

  toggleGroupExpanded(projectId, group) {
    const key = `${projectId}:${group}`
    const next = { ...get().groupExpandedByKey, [key]: !(get().groupExpandedByKey[key] ?? false) }
    writeBoolRecord(GROUP_STORAGE_KEY, next)
    set({ groupExpandedByKey: next })
  },

  async loadProjectExternalSessions(daemon, projectId, refresh = false) {
    set((s) => ({ loadingByProject: { ...s.loadingByProject, [projectId]: true } }))
    try {
      const data = await fetchProjectExternalSessions(daemon, projectId, { limit: 20, refresh })
      set((s) => ({
        byProject: { ...s.byProject, [projectId]: data },
        loadingByProject: { ...s.loadingByProject, [projectId]: false }
      }))
    } catch {
      set((s) => ({ loadingByProject: { ...s.loadingByProject, [projectId]: false } }))
    }
  },

  async loadMoreGroupSessions(daemon, projectId, group) {
    const current = get().byProject[projectId]
    const existingGroup = current?.groups.find((g) => g.group === group)
    if (!current || !existingGroup) return
    try {
      const data = await fetchProjectExternalSessions(daemon, projectId, {
        group,
        limit: 20,
        offset: existingGroup.sessions.length
      })
      const incoming = data.groups.find((g) => g.group === group)
      if (!incoming) return
      const seen = new Set(existingGroup.sessions.map((item) => item.sessionKey))
      const merged = [
        ...existingGroup.sessions,
        ...incoming.sessions.filter((item) => !seen.has(item.sessionKey))
      ]
      set((s) => ({
        byProject: {
          ...s.byProject,
          [projectId]: {
            ...current,
            groups: current.groups.map((g) =>
              g.group === group
                ? { ...g, total: incoming.total, hasMore: incoming.hasMore, sessions: merged }
                : g
            )
          }
        }
      }))
    } catch {
      // Ignore pagination errors.
    }
  },

  async openExternalSession(daemon, target) {
    useUiShellStore.getState().setWorkspaceView('chat')
    const prev = get().activeExternalSession
    if (prev && (prev.source !== target.source || prev.sessionId !== target.sessionId)) {
      setExternalSessionWatch(daemon, prev.source, prev.sessionId, false)
    }
    set({
      activeExternalSession: target,
      transcript: null,
      transcriptLoading: true,
      transcriptError: null,
      hasUnseenUpdate: false
    })
    try {
      const page = await fetchExternalTranscript(daemon, target.source, target.sessionId)
      if (get().activeExternalSession?.sessionId === target.sessionId) {
        set({
          transcript: page,
          transcriptLoading: false,
          activeExternalSession: { ...target, title: page.summary.title }
        })
        setExternalSessionWatch(daemon, target.source, target.sessionId, true)
        const usage = { name: 'external_session_opened', source: target.source } as const
        globalThis.window?.cowooDesktop?.recordUsage(usage)
      }
    } catch (error) {
      set({
        transcriptLoading: false,
        transcriptError: error instanceof Error ? error.message : String(error)
      })
    }
  },

  closeExternalSession(daemon) {
    const prev = get().activeExternalSession
    if (prev && daemon) setExternalSessionWatch(daemon, prev.source, prev.sessionId, false)
    set({
      activeExternalSession: null,
      transcript: null,
      transcriptLoading: false,
      transcriptError: null,
      hasUnseenUpdate: false
    })
  },

  async refreshActiveTranscript(daemon, silent = false) {
    const active = get().activeExternalSession
    if (!active) return
    if (!silent) set({ transcriptLoading: true, transcriptError: null })
    try {
      const page = await fetchExternalTranscript(daemon, active.source, active.sessionId)
      if (get().activeExternalSession?.sessionId === active.sessionId) {
        set({ transcript: page, transcriptLoading: false, hasUnseenUpdate: false })
      }
    } catch (error) {
      if (!silent) {
        set({
          transcriptLoading: false,
          transcriptError: error instanceof Error ? error.message : String(error)
        })
      }
    }
  },

  async loadOlderTurns(daemon) {
    const active = get().activeExternalSession
    const current = get().transcript
    if (!active || !current || !current.hasMoreOlder || current.oldestTurnIndex === null) return
    set({ loadingOlder: true })
    try {
      const older = await fetchExternalTranscript(daemon, active.source, active.sessionId, {
        beforeTurn: current.oldestTurnIndex
      })
      if (get().activeExternalSession?.sessionId === active.sessionId) {
        set({
          transcript: {
            ...current,
            turns: [...older.turns, ...current.turns],
            hasMoreOlder: older.hasMoreOlder,
            oldestTurnIndex: older.oldestTurnIndex
          },
          loadingOlder: false
        })
      }
    } catch {
      set({ loadingOlder: false })
    }
  },

  markUpdateSeen: () => set({ hasUnseenUpdate: false }),

  notifyExternalSessionUpdated(daemon, source, sessionId, atBottom) {
    const active = get().activeExternalSession
    if (!active || active.source !== source || active.sessionId !== sessionId) return
    if (atBottom && daemon) void get().refreshActiveTranscript(daemon, true)
    else set({ hasUnseenUpdate: true })
  },

  loadSettings(daemon) {
    set({ settingsScanStatus: 'scanning' })
    return enqueueExternalSessionSettingsRequest(() =>
      fetchExternalSessionSettings(daemon).then(
        (settingsResponse) => set({ settingsResponse, settingsScanStatus: 'idle' }),
        () => set({ settingsScanStatus: 'failed' })
      )
    )
  },

  updateSettings(daemon, patch) {
    const revision = patch.accessPolicy ? ++policyRevision : null
    const request = enqueueExternalSessionSettingsRequest(async () => {
      try {
        const updated = await patchExternalSessionSettings(daemon, patch)
        set((state) => {
          const sources = updated.sources ?? state.settingsResponse?.sources
          return {
            settingsResponse: sources ? { settings: updated.settings, sources } : null,
            ...(revision === policyRevision && { pendingAccessPolicy: null })
          }
        })
        return true
      } catch {
        if (revision !== null && revision !== policyRevision) return false
        set({ settingsSaveFailed: true, ...(revision !== null && { pendingAccessPolicy: null }) })
        return false
      }
    })
    set({
      settingsSaveFailed: false,
      ...(patch.accessPolicy && { pendingAccessPolicy: patch.accessPolicy })
    })
    return request
  }
}))
