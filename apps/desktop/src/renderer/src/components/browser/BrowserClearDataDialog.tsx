import { useState } from 'react'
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
import { daemonFetch } from '@/lib/daemon-client'
import { useWorkspaceStore } from '@/state/workspace-store'

interface BrowserClearDataDialogProps {
  readonly open: boolean
  onOpenChange(open: boolean): void
}

export function BrowserClearDataDialog({ open, onOpenChange }: BrowserClearDataDialogProps) {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const [history, setHistory] = useState(true)
  const [cookies, setCookies] = useState(true)
  const [cache, setCache] = useState(true)
  const [storage, setStorage] = useState(false)
  const [clearing, setClearing] = useState(false)

  const nothingSelected = !history && !cookies && !cache && !storage

  async function handleClear() {
    if (nothingSelected || clearing) return
    setClearing(true)
    try {
      if (history && daemon) {
        await daemonFetch(daemon, '/api/browser/history', { method: 'DELETE' })
      }
      if (cookies || cache || storage) {
        await window.cowooDesktop?.browser.clearBrowsingData({
          history: false,
          cookies,
          cache,
          storage
        })
      }
      onOpenChange(false)
    } finally {
      setClearing(false)
    }
  }

  const options = [
    {
      key: 'history',
      checked: history,
      toggle: setHistory,
      label: t('browser.clearHistoryLabel', 'Browsing history')
    },
    {
      key: 'cookies',
      checked: cookies,
      toggle: setCookies,
      label: t('browser.clearCookiesLabel', 'Cookies and site sign-ins')
    },
    {
      key: 'cache',
      checked: cache,
      toggle: setCache,
      label: t('browser.clearCacheLabel', 'Cached images and files')
    },
    {
      key: 'storage',
      checked: storage,
      toggle: setStorage,
      label: t('browser.clearStorageLabel', 'Site storage (localStorage, IndexedDB)')
    }
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('browser.clearData', 'Clear browsing data')}</DialogTitle>
          <DialogDescription>
            {t(
              'browser.clearDataDescription',
              'Choose which embedded browser data to remove from this device.'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-2.5">
          {options.map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2 text-xs text-foreground hover:bg-muted/40"
            >
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(event) => item.toggle(event.target.checked)}
                className="size-3.5 accent-primary"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={nothingSelected || clearing}
            onClick={() => void handleClear()}
          >
            {t('browser.clearConfirm', 'Clear data')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
