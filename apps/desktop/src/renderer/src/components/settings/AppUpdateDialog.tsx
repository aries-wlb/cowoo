import { Download } from 'lucide-react'
import Markdown from 'react-markdown'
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
import { useAppUpdateStore } from '@/state/app-update-store'

export function AppUpdateDialog() {
  const { t } = useTranslation()
  const update = useAppUpdateStore((s) => s.update)
  const dismiss = useAppUpdateStore((s) => s.dismissUpdatePrompt)
  const download = useAppUpdateStore((s) => s.downloadUpdate)

  return (
    <Dialog open={update.showUpdatePrompt} onOpenChange={(open) => !open && void dismiss()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('updates.whatsNew', {
              version: update.availableVersion ?? '',
              defaultValue: 'What’s new in Cowoo v{{version}}'
            })}
          </DialogTitle>
          <DialogDescription>
            {t('updates.downloadPrompt', 'After downloading, restart Cowoo to install the update.')}
          </DialogDescription>
        </DialogHeader>
        <div className="prose-cowoo max-h-[50vh] overflow-y-auto px-1 pb-2 text-sm">
          {update.releaseNotes ? (
            <Markdown
              skipHtml
              disallowedElements={['img']}
              components={{
                a: ({ href, children }) => (
                  <a
                    href={href}
                    onClick={(event) => {
                      event.preventDefault()
                      if (href) void window.cowooDesktop?.openExternalUrl(href)
                    }}
                  >
                    {children}
                  </a>
                )
              }}
            >
              {update.releaseNotes}
            </Markdown>
          ) : (
            <p className="text-muted-foreground">
              {t('updates.noReleaseNotes', 'Release notes are unavailable for this version.')}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => void dismiss()}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button onClick={() => void download()}>
            <Download className="size-3.5" />
            {t('updates.downloadUpdate', 'Download Update')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
