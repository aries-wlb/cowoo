import { FolderPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/section-label'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SidebarProjectItem } from './SidebarProjectItem'

export function SidebarProjectTree() {
  const { t } = useTranslation()
  const projects = useWorkspaceStore((s) => s.projects)
  const openCreateProject = useUiShellStore((s) => s.openCreateProject)

  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between px-2">
        <SectionLabel>{t('sidebar.projects', 'Projects')}</SectionLabel>
        <Button
          variant="link"
          size="xs"
          onClick={openCreateProject}
          className="h-auto px-0 py-0"
        >
          {t('sidebar.newProject', '+ New')}
        </Button>
      </div>

      {projects.length === 0 ? (
        <button
          type="button"
          onClick={openCreateProject}
          className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-2 text-left text-xs text-muted-foreground transition hover:border-foreground/30 hover:text-foreground"
        >
          <FolderPlus className="size-3.5 shrink-0 text-brand-text" />
          <span>{t('sidebar.openFolders', 'Create a Project from local folders')}</span>
        </button>
      ) : (
        <ul className="space-y-2">
          {projects.map((project) => (
            <SidebarProjectItem key={project.id} project={project} />
          ))}
        </ul>
      )}
    </section>
  )
}
