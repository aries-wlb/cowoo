import type { BrowserPermissionDecision, BrowserPermissionType } from '@cowoo/shared'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useBrowserStore } from '@/state/browser-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { AddSitePermissionDialog } from './AddSitePermissionDialog'

const PERMISSION_PAGES: readonly (readonly BrowserPermissionType[])[] = [
  ['browse', 'download'],
  ['clipboard', 'notifications'],
  ['camera', 'microphone'],
  ['geolocation']
]

export function BrowserSitePermissionsCard() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const rules = useBrowserStore((s) => s.permissions)
  const upsertPermission = useBrowserStore((s) => s.upsertPermission)
  const deletePermission = useBrowserStore((s) => s.deletePermission)
  const [pageIndex, setPageIndex] = useState(0)
  const [addOpen, setAddOpen] = useState(false)

  const columns = PERMISSION_PAGES[pageIndex] ?? PERMISSION_PAGES[0]!
  const defaultRule = rules.find((rule) => rule.pattern === 'default')
  const customRules = rules.filter((rule) => rule.pattern !== 'default')

  function updateRulePermission(
    pattern: string,
    permission: BrowserPermissionType,
    decision: BrowserPermissionDecision
  ) {
    if (!daemon) return
    void upsertPermission(daemon, { pattern, permissions: { [permission]: decision } })
  }

  const renderDecisionSelect = (
    pattern: string,
    permission: BrowserPermissionType,
    value: BrowserPermissionDecision
  ) => (
    <Select
      value={value}
      onValueChange={(next) =>
        updateRulePermission(pattern, permission, next as BrowserPermissionDecision)
      }
    >
      <SelectTrigger className="h-7 min-w-28 rounded-full px-3 text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="allow">{t('browserSettings.permAllow', 'Allow')}</SelectItem>
        <SelectItem value="ask">{t('browserSettings.permAsk', 'Ask')}</SelectItem>
        <SelectItem value="deny">{t('browserSettings.permDeny', 'Deny')}</SelectItem>
      </SelectContent>
    </Select>
  )

  const displayRows = [
    defaultRule ?? {
      id: 'default',
      pattern: 'default',
      permissions: { browse: 'ask' as const, download: 'ask' as const },
      updatedAt: 0
    },
    ...customRules
  ]

  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-0.5">
          <h3 className="text-[15px] font-semibold leading-tight text-foreground">
            {t('browserSettings.sitePermissions', 'Site permissions')}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t(
              'browserSettings.sitePermissionsHint',
              'Set default permissions and add exception rules for specific sites.'
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full"
          onClick={() => setAddOpen(true)}
        >
          <Plus className="size-3.5" />
          <span>{t('browserSettings.addSite', 'Add')}</span>
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 border-b border-border/75 px-4 py-2.5 text-xs font-medium text-muted-foreground">
          <span>{t('browserSettings.siteOrPattern', 'Site or pattern')}</span>
          <span>{t(`browserSettings.perm_${columns[0]!}`)}</span>
          <span>{columns[1] ? t(`browserSettings.perm_${columns[1]}`) : ''}</span>
          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={pageIndex === 0}
              onClick={() => setPageIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={pageIndex >= PERMISSION_PAGES.length - 1}
              onClick={() => setPageIndex((i) => Math.min(PERMISSION_PAGES.length - 1, i + 1))}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>

        <div className="divide-y divide-border/75">
          {displayRows.map((rule) => {
            const isDefault = rule.pattern === 'default'
            return (
              <div
                key={rule.id}
                className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-[13px]"
              >
                <span className="truncate font-medium text-foreground">
                  {isDefault ? t('browserSettings.defaultSite', 'Default') : rule.pattern}
                </span>
                <div>
                  {renderDecisionSelect(
                    rule.pattern,
                    columns[0]!,
                    rule.permissions[columns[0]!] ?? defaultRule?.permissions[columns[0]!] ?? 'ask'
                  )}
                </div>
                <div>
                  {columns[1]
                    ? renderDecisionSelect(
                        rule.pattern,
                        columns[1],
                        rule.permissions[columns[1]] ??
                          defaultRule?.permissions[columns[1]] ??
                          'ask'
                      )
                    : null}
                </div>
                <div className="flex w-12 justify-end">
                  {!isDefault && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={t('common.delete', 'Delete')}
                      onClick={() => daemon && void deletePermission(daemon, rule.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <p className="px-1 text-xs text-muted-foreground">
        {t(
          'browserSettings.customSitesFooter',
          'Only sites with custom permissions are shown here.'
        )}
      </p>

      <AddSitePermissionDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSubmit={async (pattern, browse, download) => {
          if (!daemon) return
          await upsertPermission(daemon, { pattern, permissions: { browse, download } })
        }}
      />
    </section>
  )
}
