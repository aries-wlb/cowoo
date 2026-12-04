import { create } from 'zustand'
import { useUiShellStore } from './ui-shell-store'
import {
  enqueueExternalSessionSettingsRequest,
  fetchExternalSessions,
  fetchExternalSessionSettings,
  fetchExternalTranscript,
  mergeExternalGroupPage,
  patchExternalSessionSettings,
  readBoolFlag,
  readBoolRecord,
  setExternalSessionWatch,
  writeBoolFlag,
  writeBoolRecord,
  type ActiveExternalSession,
  type ExternalSessionsState
} from './external-sessions-client'

export type { ActiveExternalSession }

const SECTION_STORAGE_KEY = 'cowoo.sidebar.externalSessionsTopExpanded'
const GROUP_STORAGE_KEY = 'cowoo.sidebar.externalSessionGroupsTopExpanded'
let policyRevision = 0
let listRequestSeq = 0

export const useExternalSessionsStore = create<ExternalSessionsState>((set, get) => ({
  externalSessions: null,
  externalLoading: false,
  externalQuery: '',
  sectionExpanded: readBoolFlag(SECTION_STORAGE_KEY, false),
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

  toggleSectionExpanded() {
    const nextVal = !get().sectionExpanded
    writeBoolFlag(SECTION_STORAGE_KEY, nextVal)
    set({ sectionExpanded: nextVal })
    return nextVal
  },

  toggleGroupExpanded(group) {
    const next = {
      ...get().groupExpandedByKey,
      [group]: !(get().groupExpandedByKey[group] ?? false)
    }
    writeBoolRecord(GROUP_STORAGE_KEY, next)
    set({ groupExpandedByKey: next })
  },

  setExternalQuery: (externalQuery) => set({ externalQuery }),

  async loadExternalSessions(daemon, options = {}) {
    const seq = ++listRequestSeq
    const query = options.query ?? get().externalQuery
    set({ externalLoading: true })
    try {
      const data = await fetchExternalSessions(daemon, {
        query,
        limit: 20,
        refresh: options.refresh
      })
      if (seq === listRequestSeq) set({ externalSessions: data, externalLoading: false })
    } catch {
      if (seq === listRequestSeq) set({ externalLoading: false })
    }
  },

  async loadMoreGroupSessions(daemon, group) {
    const current = get().externalSessions
    const existingGroup = current?.groups.find((g) => g.group === group)
    if (!current || !existingGroup) return
    try {
      const data = await fetchExternalSessions(daemon, {
        group,
        query: get().externalQuery,
        limit: 20,
        offset: existingGroup.sessions.length
      })
      const merged = mergeExternalGroupPage(current, group, data)
      if (merged) set({ externalSessions: merged })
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
