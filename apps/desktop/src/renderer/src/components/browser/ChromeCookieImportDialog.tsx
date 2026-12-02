import type { ChromeCookieImportResult, ChromeProfileInfo } from '@cowoo/shared'
import { Check, Cookie, FolderOpen, ShieldAlert, UserRound } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { cn } from '@/lib/class-names'

interface ChromeCookieImportDialogProps {
  readonly open: boolean
  onOpenChange(open: boolean): void
}

export function ChromeCookieImportDialog({ open, onOpenChange }: ChromeCookieImportDialogProps) {
  const { t } = useTranslation()
  const [customDir, setCustomDir] = useState<string | undefined>(undefined)
  const [profiles, setProfiles] = useState<ChromeProfileInfo[]>([])
  const [permissionDenied, setPermissionDenied] = useState(false)
  const [loadingProfiles, setLoadingProfiles] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState<ChromeCookieImportResult | null>(null)

  const loadProfiles = useCallback(async (dirOverride?: string) => {
    setLoadingProfiles(true)
    setResult(null)
    try {
      const discovery = await window.cowooDesktop?.browser?.listChromeProfiles?.(dirOverride)
      const list = discovery?.profiles ?? []
      setProfiles(list)
      setPermissionDenied(discovery?.permissionDenied ?? false)
      setSelectedId((list.find((item) => item.hasCookies) ?? list[0])?.id ?? '')
    } catch {
      setProfiles([])
      setPermissionDenied(false)
      setSelectedId('')
    } finally {
      setLoadingProfiles(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    void loadProfiles(customDir)
  }, [customDir, loadProfiles, open])

  async function handlePickFolder() {
    const picked = await window.cowooDesktop?.browser?.pickChromeDataDir?.()
    if (picked) {
      setCustomDir(picked)
    }
  }

  async function handleImport() {
    if (!selectedId || importing) return
    setImporting(true)
    setResult(null)
    try {
      const outcome = await window.cowooDesktop?.browser?.importChromeCookies?.(
        selectedId,
        customDir
      )
      if (outcome) setResult(outcome)
    } finally {
      setImporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t('browserSettings.importChromeCookies', 'Import Chrome cookies')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'browserSettings.importChromeCookiesDialogHint',
              'Select a local Chrome profile. macOS will ask for Keychain access to decrypt Chrome cookies. Passwords are not imported.'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 max-h-60 space-y-1.5 overflow-y-auto">
          {loadingProfiles ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {t('common.loading', 'Loading...')}
            </div>
          ) : permissionDenied ? (
            <div className="space-y-3 rounded-lg border border-border bg-muted/35 p-3.5 text-xs">
              <div className="flex items-start gap-2 text-foreground">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <p className="leading-relaxed">
                  {t(
                    'browserSettings.chromePermissionDenied',
                    'macOS blocked access to Google Chrome data. Select the Chrome folder manually or grant Full Disk Access in System Settings, then retry.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void handlePickFolder()}
                >
                  <FolderOpen className="size-3.5" />
                  <span>{t('browserSettings.selectChromeFolder', 'Select Chrome folder...')}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void window.cowooDesktop?.browser?.openMacPrivacySettings?.()}
                >
                  {t('browserSettings.openPrivacySettings', 'Open System Settings')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void loadProfiles(customDir)}
                >
                  {t('browserSettings.retryScan', 'Retry')}
                </Button>
              </div>
            </div>
          ) : profiles.length === 0 ? (
            <div className="space-y-2.5 rounded-lg border border-border p-4 text-center text-xs text-muted-foreground">
              <p>
                {t(
                  'browserSettings.noChromeProfiles',
                  'No local Google Chrome profiles were found.'
                )}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handlePickFolder()}
              >
                <FolderOpen className="size-3.5" />
                <span>{t('browserSettings.selectChromeFolder', 'Select Chrome folder...')}</span>
              </Button>
            </div>
          ) : (
            profiles.map((profile) => {
              const selected = profile.id === selectedId
              return (
                <button
                  key={profile.id}
                  type="button"
                  disabled={!profile.hasCookies || importing}
                  onClick={() => setSelectedId(profile.id)}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition disabled:opacity-50',
                    selected
                      ? 'border-ring bg-brand-soft/60 text-foreground'
                      : 'border-border hover:bg-muted/40'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserRound className="size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-foreground">
                        {profile.name}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {profile.userName || profile.id}
                      </div>
                    </div>
                  </div>
                  {selected && <Check className="size-4 shrink-0 text-brand-text" />}
                </button>
              )
            })
          )}
        </div>

        {result && (
          <div
            className={cn(
              'mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
              result.error
                ? 'border-destructive/40 bg-destructive/10 text-destructive'
                : 'border-border bg-muted/40 text-foreground'
            )}
          >
            <Cookie className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {result.error ??
                t('browserSettings.importCookiesSuccess', {
                  imported: result.imported,
                  skipped: result.skipped
                })}
            </span>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t('common.close', 'Close')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedId || importing}
            onClick={() => void handleImport()}
          >
            {importing
              ? t('browserSettings.importing', 'Importing...')
              : t('browserSettings.importConfirm', 'Import cookies')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
