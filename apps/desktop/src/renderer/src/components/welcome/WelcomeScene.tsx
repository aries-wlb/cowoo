import {
  ArrowRight,
  Check,
  ClipboardCheck,
  Code2,
  FileText,
  Folder,
  GitBranch,
  MessagesSquare,
  Repeat2
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { WelcomePage } from './WelcomeGuide'
import './welcome-scene.css'

export function WelcomeScene({ page }: { page: WelcomePage }) {
  const { t } = useTranslation()
  const developer = t('welcomeScene.developer')
  const tester = t('welcomeScene.tester')
  const file = 'login-checklist.md'
  return (
    <div
      aria-hidden="true"
      className="welcome-scene flex h-full items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/55 p-5"
    >
      <div className="w-full max-w-md rounded-lg border border-border bg-card shadow-sm">
        <div className="flex items-center gap-2 border-b border-border px-4 py-2 text-[13px] font-medium text-muted-foreground">
          {page === 'files' ? <FileText /> : page === 'team' ? <Folder /> : <MessagesSquare />}
          {page === 'files' ? file : t('welcomeScene.project')}
        </div>
        {page === 'workspace' && (
          <div className="space-y-2 p-4 text-[13px]">
            <div className="welcome-beat ml-auto w-fit max-w-[88%] rounded-lg bg-muted px-3 py-2">
              {t('welcomeScene.request')}
            </div>
            <div className="welcome-beat flex items-center gap-2 text-brand-text">
              <Code2 />
              {developer}
            </div>
            <div className="welcome-beat ml-6 text-muted-foreground">
              {t('welcomeScene.lookup')}
            </div>
          </div>
        )}
        {page === 'team' && (
          <div className="grid grid-cols-2 gap-3 p-4">
            {(
              [
                [developer, 'devRole', Code2],
                [tester, 'testRole', ClipboardCheck]
              ] as const
            ).map(([name, role, Icon]) => (
              <div key={role} className="welcome-beat rounded-lg border border-border p-3">
                <Icon className="mb-2 text-brand-text" />
                <div className="text-sm font-medium">{name}</div>
                <div className="mt-1 text-[13px] text-muted-foreground">
                  {t(`welcomeScene.${role}`)}
                </div>
              </div>
            ))}
          </div>
        )}
        {page === 'relay' && (
          <div className="space-y-3 p-4 text-[13px]">
            <div className="welcome-beat flex items-center gap-2">
              <Code2 />
              <strong>@{developer}</strong>
              <span>{t('welcomeScene.trace')}</span>
            </div>
            <div className="welcome-beat flex items-center gap-2 rounded-md bg-brand-soft px-3 py-2 text-brand-text">
              <Repeat2 />
              {developer}
              <ArrowRight />
              {tester}
            </div>
            <div className="welcome-beat flex items-center gap-2">
              <ClipboardCheck />
              <strong>{tester}</strong>
              <span>{t('welcomeScene.write')}</span>
            </div>
          </div>
        )}
        {page === 'files' && (
          <div className="space-y-3 p-4 text-[13px]">
            <div className="welcome-beat flex items-center gap-2 font-medium">
              <GitBranch />
              {t('welcomeScene.checklist')}
            </div>
            {['valid', 'expired'].map((key) => (
              <div key={key} className="welcome-beat flex items-center gap-2 text-muted-foreground">
                <Check className="text-brand-text" />
                {t(`welcomeScene.${key}`)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
