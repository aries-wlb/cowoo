import { z } from 'zod'

export const BrowserUrlOpenTargetSchema = z.enum(['cowoo', 'system'])
export type BrowserUrlOpenTarget = z.infer<typeof BrowserUrlOpenTargetSchema>

export const BrowserPermissionDecisionSchema = z.enum(['allow', 'ask', 'deny'])
export type BrowserPermissionDecision = z.infer<typeof BrowserPermissionDecisionSchema>

export const BROWSER_PERMISSION_TYPES = [
  'browse',
  'download',
  'clipboard',
  'notifications',
  'camera',
  'microphone',
  'geolocation'
] as const

export const BrowserPermissionTypeSchema = z.enum(BROWSER_PERMISSION_TYPES)
export type BrowserPermissionType = z.infer<typeof BrowserPermissionTypeSchema>

export const DEFAULT_BROWSER_SETTINGS = {
  agentMcpEnabled: true,
  webUrlOpenTarget: 'cowoo',
  localUrlOpenTarget: 'cowoo',
  downloadDir: null,
  askBeforeDownload: false
} as const

export const BrowserSettingsSchema = z.object({
  agentMcpEnabled: z.boolean().default(DEFAULT_BROWSER_SETTINGS.agentMcpEnabled),
  webUrlOpenTarget: BrowserUrlOpenTargetSchema.default(DEFAULT_BROWSER_SETTINGS.webUrlOpenTarget),
  localUrlOpenTarget: BrowserUrlOpenTargetSchema.default(
    DEFAULT_BROWSER_SETTINGS.localUrlOpenTarget
  ),
  downloadDir: z.string().min(1).nullable().default(DEFAULT_BROWSER_SETTINGS.downloadDir),
  askBeforeDownload: z.boolean().default(DEFAULT_BROWSER_SETTINGS.askBeforeDownload)
})
export type BrowserSettings = z.infer<typeof BrowserSettingsSchema>

export const UpdateBrowserSettingsInputSchema = z.object({
  agentMcpEnabled: z.boolean().optional(),
  webUrlOpenTarget: BrowserUrlOpenTargetSchema.optional(),
  localUrlOpenTarget: BrowserUrlOpenTargetSchema.optional(),
  downloadDir: z.string().min(1).nullable().optional(),
  askBeforeDownload: z.boolean().optional()
})
export type UpdateBrowserSettingsInput = z.infer<typeof UpdateBrowserSettingsInputSchema>

export const BrowserSitePermissionsMapSchema = z.partialRecord(
  BrowserPermissionTypeSchema,
  BrowserPermissionDecisionSchema
)
export type BrowserSitePermissionsMap = z.infer<typeof BrowserSitePermissionsMapSchema>

export const BrowserSitePermissionRuleSchema = z.object({
  id: z.string().min(1),
  pattern: z.string().min(1),
  permissions: BrowserSitePermissionsMapSchema,
  updatedAt: z.number().int()
})
export type BrowserSitePermissionRule = z.infer<typeof BrowserSitePermissionRuleSchema>

export const UpsertBrowserSitePermissionInputSchema = z.object({
  pattern: z.string().trim().min(1).max(255),
  permissions: BrowserSitePermissionsMapSchema
})
export type UpsertBrowserSitePermissionInput = z.infer<
  typeof UpsertBrowserSitePermissionInputSchema
>

export const BrowserHistoryEntrySchema = z.object({
  id: z.string().min(1),
  url: z.string().min(1),
  title: z.string(),
  faviconUrl: z.string().nullable(),
  visitedAt: z.number().int()
})
export type BrowserHistoryEntry = z.infer<typeof BrowserHistoryEntrySchema>

export const RecordBrowserHistoryInputSchema = z.object({
  url: z.string().trim().min(1).max(4096),
  title: z.string().max(512).default(''),
  faviconUrl: z.string().max(4096).nullable().optional()
})
export type RecordBrowserHistoryInput = z.infer<typeof RecordBrowserHistoryInputSchema>

export const BrowserHistoryPageSchema = z.object({
  items: z.array(BrowserHistoryEntrySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive()
})
export type BrowserHistoryPage = z.infer<typeof BrowserHistoryPageSchema>

export const BrowserViewBoundsSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative()
})
export type BrowserViewBounds = z.infer<typeof BrowserViewBoundsSchema>

export const BrowserDevicePresetSchema = z.enum(['desktop', 'mobile', 'tablet'])
export type BrowserDevicePreset = z.infer<typeof BrowserDevicePresetSchema>

export const BrowserTabStateSchema = z.object({
  tabId: z.string().min(1),
  url: z.string(),
  title: z.string(),
  faviconUrl: z.string().nullable(),
  isLoading: z.boolean(),
  canGoBack: z.boolean(),
  canGoForward: z.boolean(),
  isSecure: z.boolean(),
  zoomFactor: z.number().positive(),
  devicePreset: BrowserDevicePresetSchema.default('desktop')
})
export type BrowserTabState = z.infer<typeof BrowserTabStateSchema>

export const BrowserFindResultSchema = z.object({
  tabId: z.string().min(1),
  activeMatchOrdinal: z.number().int().nonnegative(),
  matches: z.number().int().nonnegative(),
  finalUpdate: z.boolean()
})
export type BrowserFindResult = z.infer<typeof BrowserFindResultSchema>

export const ClearBrowserDataInputSchema = z.object({
  history: z.boolean().default(false),
  cookies: z.boolean().default(false),
  cache: z.boolean().default(false),
  storage: z.boolean().default(false)
})
export type ClearBrowserDataInput = z.infer<typeof ClearBrowserDataInputSchema>

export const PickedBrowserElementSchema = z.object({
  tabId: z.string().min(1),
  pageUrl: z.string(),
  pageTitle: z.string(),
  selector: z.string(),
  tagName: z.string(),
  textSnippet: z.string(),
  outerHtmlSnippet: z.string(),
  boundingRect: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number()
  }),
  computedStyles: z.record(z.string(), z.string()),
  sourceHint: z
    .object({
      filePath: z.string(),
      line: z.number().int().optional(),
      componentName: z.string().optional()
    })
    .optional(),
  screenshotDataUrl: z.string().optional()
})
export type PickedBrowserElement = z.infer<typeof PickedBrowserElementSchema>

export const BrowserDownloadStateSchema = z.enum([
  'progressing',
  'completed',
  'cancelled',
  'interrupted'
])
export type BrowserDownloadState = z.infer<typeof BrowserDownloadStateSchema>

export const BrowserDownloadItemSchema = z.object({
  id: z.string().min(1),
  filename: z.string().min(1),
  url: z.string(),
  savePath: z.string(),
  receivedBytes: z.number().nonnegative(),
  totalBytes: z.number().nonnegative(),
  state: BrowserDownloadStateSchema,
  startedAt: z.number().int()
})
export type BrowserDownloadItem = z.infer<typeof BrowserDownloadItemSchema>

export const ChromeProfileInfoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  userName: z.string().default(''),
  hasCookies: z.boolean()
})
export type ChromeProfileInfo = z.infer<typeof ChromeProfileInfoSchema>

export const ChromeProfilesDiscoveryResultSchema = z.object({
  profiles: z.array(ChromeProfileInfoSchema),
  chromeDir: z.string(),
  permissionDenied: z.boolean(),
  error: z.string().optional()
})
export type ChromeProfilesDiscoveryResult = z.infer<typeof ChromeProfilesDiscoveryResultSchema>

export const ChromeCookieImportResultSchema = z.object({
  imported: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  error: z.string().optional()
})
export type ChromeCookieImportResult = z.infer<typeof ChromeCookieImportResultSchema>

export const BrowserCommandRequestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('open'),
    url: z.string().min(1),
    tabId: z.string().min(1).optional()
  }),
  z.object({
    action: z.literal('list_tabs')
  }),
  z.object({
    action: z.literal('read_page'),
    tabId: z.string().min(1).optional()
  }),
  z.object({
    action: z.literal('click'),
    selector: z.string().min(1),
    tabId: z.string().min(1).optional()
  }),
  z.object({
    action: z.literal('fill'),
    selector: z.string().min(1),
    value: z.string(),
    tabId: z.string().min(1).optional()
  }),
  z.object({
    action: z.literal('screenshot'),
    tabId: z.string().min(1).optional()
  }),
  z.object({
    action: z.literal('console_logs'),
    tabId: z.string().min(1).optional()
  })
])
export type BrowserCommandRequest = z.infer<typeof BrowserCommandRequestSchema>

export const BrowserCommandResultSchema = z.object({
  ok: z.boolean(),
  tabId: z.string().optional(),
  url: z.string().optional(),
  title: z.string().optional(),
  text: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
  error: z.string().optional()
})
export type BrowserCommandResult = z.infer<typeof BrowserCommandResultSchema>
