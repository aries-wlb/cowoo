import { z } from 'zod'

export const COWOO_DOWNLOADS_URL = 'https://cowoo.dev/#download'

export const AppUpdatePhaseSchema = z.enum([
  'idle',
  'checking',
  'available',
  'downloading',
  'downloaded',
  'up_to_date',
  'unsupported',
  'error'
])
export type AppUpdatePhase = z.infer<typeof AppUpdatePhaseSchema>

export const AppUpdateStateSchema = z.object({
  phase: AppUpdatePhaseSchema,
  autoUpdate: z.boolean(),
  showUpdatePrompt: z.boolean(),
  currentVersion: z.string().min(1),
  availableVersion: z.string().nullable(),
  releaseName: z.string().nullable(),
  releaseNotes: z.string().nullable(),
  downloadPercent: z.number().min(0).max(100).nullable(),
  errorMessage: z.string().nullable(),
  lastCheckedAt: z.number().int().nullable(),
  releaseUrl: z.string().nullable()
})
export type AppUpdateState = z.infer<typeof AppUpdateStateSchema>

export function createInitialAppUpdateState(currentVersion: string): AppUpdateState {
  return {
    phase: 'idle',
    autoUpdate: true,
    showUpdatePrompt: false,
    currentVersion,
    availableVersion: null,
    releaseName: null,
    releaseNotes: null,
    downloadPercent: null,
    errorMessage: null,
    lastCheckedAt: null,
    releaseUrl: COWOO_DOWNLOADS_URL
  }
}
