import { writeDiagnosticLog } from '@cowoo/shared'
import type { Automation } from '@cowoo/shared'
import { Clock, PanelLeft, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useAutomationsStore } from '@/state/automations-store'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { AutomationCard } from './AutomationCard'
import { AutomationEditorDialog } from './AutomationEditorDialog'

export function AutomationsWorkspace() {
  const { t } = useTranslation()
  const sidebarOpen = useUiShellStore((s) => s.sidebarOpen)
  const setSidebarOpen = useUiShellStore((s) => s.setSidebarOpen)
  const projects = useWorkspaceStore((s) => s.projects)
  const automations = useAutomationsStore((s) => s.automations)
  const loadAutomations = useAutomationsStore((s) => s.loadAutomations)

  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<Automation | null>(null)

  useEffect(() => {
    void loadAutomations()
  }, [loadAutomations])

  const projectsById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])

  useEffect(() => {
    const { agentsByProject, loadProjectChildren } = useWorkspaceStore.getState()
    const projectIds = new Set(automations.map((automation) => automation.projectId))
    for (const id of projectIds) {
      if (id && projectsById.has(id) && !agentsByProject[id]) {
        void loadProjectChildren(id).catch(() =>
          writeDiagnosticLog(console.warn, 'renderer', 'automation_project_load_failed')
        )
      }
    }
  }, [automations, projectsById])

  const openCreate = () => {
    setEditing(null)
    setEditorOpen(true)
  }

  const openEdit = (automation: Automation) => {
    setEditing(automation)
    setEditorOpen(true)
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-background">
      <header className="titlebar-drag flex h-12 shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2">
          {!sidebarOpen && (
            <>
              <div aria-hidden="true" className="traffic-light-pad hidden [.mac-window_&]:block" />
              <Button
                className="titlebar-no-drag"
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setSidebarOpen(true)}
                aria-label={t('sidebar.expand', 'Expand Sidebar')}
              >
                <PanelLeft className="size-4" />
              </Button>
            </>
          )}
          <Clock className="size-4 text-muted-foreground" />
          <h1 className="text-sm font-semibold text-foreground">
            {t('automations.title', 'Automations')}
          </h1>
        </div>
        <div className="titlebar-no-drag">
          <Button type="button" size="sm" onClick={openCreate}>
            <Plus className="mr-1.5 size-3.5" />
            {t('automations.newButton', 'New Automation')}
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-3xl space-y-3">
          {automations.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border py-16 text-center">
              <Clock className="size-8 text-muted-foreground/60" />
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-foreground">
                  {t('automations.emptyTitle', 'No automations yet')}
                </h2>
                <p className="max-w-md text-xs text-muted-foreground">
                  {t(
                    'automations.emptyDescription',
                    'Schedule recurring natural-language tasks manually or ask any agent to create one via Cowoo MCP.'
                  )}
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={openCreate}>
                <Plus className="mr-1.5 size-3.5" />
                {t('automations.newButton', 'New Automation')}
              </Button>
            </div>
          ) : (
            automations.map((item) => (
              <AutomationCard
                key={item.id}
                automation={item}
                project={item.projectId ? projectsById.get(item.projectId) : undefined}
                onEdit={openEdit}
              />
            ))
          )}
        </div>
      </div>

      <AutomationEditorDialog
        open={editorOpen}
        editing={editing}
        onClose={() => setEditorOpen(false)}
      />
    </main>
  )
}
