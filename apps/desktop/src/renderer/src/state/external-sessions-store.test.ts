import type { DaemonRuntimeInfo, ExternalSessionSettingsResponse } from '@cowoo/shared'
import { beforeEach, expect, it, vi } from 'vitest'
import type { patchExternalSessionSettings } from './external-sessions-client'
import { useExternalSessionsStore } from './external-sessions-store'

const { patchSettings } = vi.hoisted(() => ({
  patchSettings: vi.fn<typeof patchExternalSessionSettings>()
}))
vi.mock('./external-sessions-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./external-sessions-client')>()),
  readBoolFlag: () => false,
  readBoolRecord: () => ({}),
  patchExternalSessionSettings: patchSettings
}))
vi.mock('@/lib/daemon-client', () => ({ daemonFetch: vi.fn() }))
vi.mock('./ui-shell-store', () => ({ useUiShellStore: {} }))

const daemon: DaemonRuntimeInfo = {
  host: '127.0.0.1',
  port: 3000,
  pid: 1,
  token: 'test-daemon-token',
  startedAt: 0
}
const original: ExternalSessionSettingsResponse = {
  settings: {
    accessPolicy: 'referenced_only',
    enabledGroups: { claude: true, codex: true, cursor: true, antigravity: true }
  },
  sources: []
}
const projectSearch = {
  settings: { ...original.settings, accessPolicy: 'project_search' }
} as const
const { getState, setState } = useExternalSessionsStore

beforeEach(() => {
  patchSettings.mockReset()
  setState({ settingsResponse: original, pendingAccessPolicy: null, settingsSaveFailed: false })
})

it('shows the latest selection immediately and saves rapid changes in order', async () => {
  const firstResponse = Promise.withResolvers<typeof projectSearch>()
  const secondResponse = Promise.withResolvers<Pick<ExternalSessionSettingsResponse, 'settings'>>()
  patchSettings
    .mockReturnValueOnce(firstResponse.promise)
    .mockReturnValueOnce(secondResponse.promise)

  const first = getState().updateSettings(daemon, { accessPolicy: 'project_search' })
  expect(getState().pendingAccessPolicy).toBe('project_search')
  const second = getState().updateSettings(daemon, { accessPolicy: 'referenced_only' })
  expect(getState().pendingAccessPolicy).toBe('referenced_only')
  await Promise.resolve()
  expect(patchSettings).toHaveBeenCalledTimes(1)

  firstResponse.resolve(projectSearch)
  expect(await first).toBe(true)
  expect(getState().pendingAccessPolicy).toBe('referenced_only')
  expect(patchSettings).toHaveBeenNthCalledWith(2, daemon, { accessPolicy: 'referenced_only' })

  secondResponse.resolve({ settings: original.settings })
  expect(await second).toBe(true)
  expect(getState().pendingAccessPolicy).toBeNull()
  expect(getState().settingsResponse).toEqual(original)
})

it('restores the confirmed selection if the save fails', async () => {
  patchSettings.mockRejectedValueOnce(new Error('Save failed'))

  const request = getState().updateSettings(daemon, { accessPolicy: 'project_search' })
  expect(getState().pendingAccessPolicy).toBe('project_search')
  expect(await request).toBe(false)
  expect(getState().pendingAccessPolicy).toBeNull()
  expect(getState().settingsResponse).toEqual(original)
  expect(getState().settingsSaveFailed).toBe(true)
})
