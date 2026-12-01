import { FolderPlus } from 'lucide-react'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/section-label'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SidebarProjectItem } from './SidebarProjectItem'

export function SidebarProjectTree() {
  const { t } = useTranslation()
  const projects = useWorkspaceStore((s) => s.projects)
  const createProject = useWorkspaceStore((s) => s.createProject)

  const handleCreateProject = useCallback(async () => {
    const folders = (await window.cowooDesktop?.pickFolders()) ?? []
    if (folders.length === 0) {
      return
    }
    const inferredName = folders[0]?.split('/').filter(Boolean).at(-1) ?? 'Untitled Project'
    await createProject(inferredName, folders)
  }, [createProject])

  return (
    <section className="space-y-1">
      <div className="mb-1 flex items-center justify-between px-2">
        <SectionLabel>{t('sidebar.projects', 'Projects')}</SectionLabel>
        <Button
          variant="link"
          size="xs"
          onClick={() => void handleCreateProject()}
          className="h-auto px-0 py-0"
        >
          {t('sidebar.newProject', '+ New')}
        </Button>
      </div>

      {projects.length === 0 ? (
        <button
          type="button"
          onClick={() => void handleCreateProject()}
          className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-2 text-left text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-sidebar-accent hover:text-foreground"
        >
          <FolderPlus className="size-3.5 shrink-0 text-brand-text" />
          <span>{t('sidebar.openFolders', 'Open 1..N folders as Project')}</span>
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
