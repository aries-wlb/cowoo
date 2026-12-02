import cowooLogo from '../../../../resources/icons/linux/128x128.png'
import { Loader2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function AppLoadingScreen() {
  const { t } = useTranslation()

  return (
    <div className="relative grid h-screen w-screen place-items-center bg-background text-foreground">
      <div className="titlebar-drag absolute inset-x-0 top-0" />
      <div className="relative">
        <img src={cowooLogo} width="48" height="48" alt="Cowoo" />
        <div
          role="status"
          className="absolute left-1/2 top-full mt-3 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
          <span>{t('app.loadingWorkspace', 'Loading workspace...')}</span>
        </div>
      </div>
    </div>
  )
}
