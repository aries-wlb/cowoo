import type { BrowserPermissionDecision } from '@cowoo/shared'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

interface AddSitePermissionDialogProps {
  readonly open: boolean
  onOpenChange(open: boolean): void
  onSubmit(
    pattern: string,
    browse: BrowserPermissionDecision,
    download: BrowserPermissionDecision
  ): Promise<void>
}

export function AddSitePermissionDialog({
  open,
  onOpenChange,
  onSubmit
}: AddSitePermissionDialogProps) {
  const { t } = useTranslation()
  const [pattern, setPattern] = useState('')
  const [browse, setBrowse] = useState<BrowserPermissionDecision>('allow')
  const [download, setDownload] = useState<BrowserPermissionDecision>('ask')

  async function handleConfirm() {
    const trimmed = pattern.trim()
    if (!trimmed) return
    await onSubmit(trimmed, browse, download)
    setPattern('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('browserSettings.addSiteTitle', 'Add site permission')}</DialogTitle>
        </DialogHeader>
        <div className="mt-3 space-y-3">
          <input
            type="text"
            value={pattern}
            placeholder={t(
              'browserSettings.sitePatternPlaceholder',
              'e.g. github.com, *.internal.dev, localhost:3000'
            )}
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-ring"
            onChange={(event) => setPattern(event.target.value)}
          />
          <div className="flex items-center justify-between text-xs">
            <span>{t('browserSettings.perm_browse', 'Browse')}</span>
            <Select
              value={browse}
              onValueChange={(val) => setBrowse(val as BrowserPermissionDecision)}
            >
              <SelectTrigger className="h-7 w-32 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="allow">{t('browserSettings.permAllow', 'Allow')}</SelectItem>
                <SelectItem value="ask">{t('browserSettings.permAsk', 'Ask')}</SelectItem>
                <SelectItem value="deny">{t('browserSettings.permDeny', 'Deny')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span>{t('browserSettings.perm_download', 'Download')}</span>
            <Select
              value={download}
              onValueChange={(val) => setDownload(val as BrowserPermissionDecision)}
            >
              <SelectTrigger className="h-7 w-32 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="allow">{t('browserSettings.permAllow', 'Allow')}</SelectItem>
                <SelectItem value="ask">{t('browserSettings.permAsk', 'Ask')}</SelectItem>
                <SelectItem value="deny">{t('browserSettings.permDeny', 'Deny')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!pattern.trim()}
            onClick={() => void handleConfirm()}
          >
            {t('browserSettings.addSite', 'Add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
