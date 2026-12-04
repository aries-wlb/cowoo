import { Download } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SettingsRow } from './SettingsGroup'

export function DaemonLogRow() {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'exporting' | 'saved' | 'missing' | 'error'>('idle')
  const exportDaemonLog = window.cowooDesktop?.exportDaemonLog

  async function exportLog() {
    if (!exportDaemonLog || state === 'exporting') return
    setState('exporting')
    try {
      const result = await exportDaemonLog()
      setState(result === 'cancelled' ? 'idle' : result)
    } catch {
      setState('error')
    }
  }

  const feedback =
    state === 'saved'
      ? t('settings.daemonLogExported', 'Daemon log exported.')
      : state === 'missing'
        ? t('settings.daemonLogMissing', 'No daemon log is available yet.')
        : state === 'error'
          ? t('settings.daemonLogExportFailed', 'Could not export the daemon log.')
          : null

  return (
    <div>
      <SettingsRow
        label={t('settings.diagnosticLogs', 'Diagnostic logs')}
        description={t(
          'settings.diagnosticLogsDescription',
          'Export diagnostic logs to share with the Cowoo developers so they can diagnose your issue faster.'
        )}
        control={
          <Button
            variant="outline"
            size="sm"
            disabled={!exportDaemonLog || state === 'exporting'}
            onClick={() => void exportLog()}
          >
            <Download aria-hidden="true" className="size-3.5" />
            {t('settings.exportLog', 'Export logs')}
          </Button>
        }
      />
      {feedback && (
        <p role="status" className="pb-2.5 text-xs text-muted-foreground">
          {feedback}
        </p>
      )}
    </div>
  )
}
