import { CheckCircle2, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function WelcomeMacPermissionsScene() {
  const { t } = useTranslation()
  const [granted, setGranted] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(false)

  const checkAccess = useCallback(async () => {
    setChecking(true)
    try {
      const ok = await window.cowooDesktop?.browser?.checkMacFullDiskAccess?.()
      setGranted(ok ?? false)
    } catch {
      setGranted(false)
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    void checkAccess()
    const onFocus = () => void checkAccess()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [checkAccess])

  return (
    <div className="flex h-full w-full items-center justify-center rounded-2xl border border-border/70 bg-muted/35 p-6">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-text">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground">
                {t('welcome.fullDiskAccessTitle', 'Full Disk Access')}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {t('welcome.fullDiskAccessHint', 'Privacy & Security -> Full Disk Access -> Cowoo')}
              </p>
            </div>
          </div>
          {granted !== null && (
            <span
              className={
                granted
                  ? 'inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400'
                  : 'inline-flex shrink-0 items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400'
              }
            >
              {granted && <CheckCircle2 className="size-3" />}
              {granted
                ? t('welcome.permissionGranted', 'Granted')
                : t('welcome.permissionNeeded', 'Not granted')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant={granted ? 'outline' : 'default'}
            onClick={() => void window.cowooDesktop?.browser?.openMacPrivacySettings?.()}
          >
            <ExternalLink className="size-3.5" />
            <span>{t('browserSettings.openPrivacySettings', 'Open System Settings')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={checking}
            onClick={() => void checkAccess()}
          >
            <RefreshCw className={`size-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{t('welcome.recheckPermission', 'Check again')}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
