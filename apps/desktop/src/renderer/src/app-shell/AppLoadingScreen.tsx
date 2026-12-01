import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function AppLoadingScreen() {
  const { t } = useTranslation()

  return (
    <div className="flex h-screen w-screen flex-col bg-background text-foreground">
      <div className="titlebar-drag shrink-0" />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 pb-10">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground shadow-sm">
          C
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span>{t('app.loadingWorkspace', 'Loading workspace...')}</span>
        </div>
      </div>
    </div>
  )
}
