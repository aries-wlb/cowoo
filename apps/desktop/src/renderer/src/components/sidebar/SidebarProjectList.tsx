import type { Project } from '@cowoo/shared'
import { FolderPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/section-label'
import { cn } from '@/lib/class-names'

interface SidebarProjectListProps {
  readonly projects: readonly Project[]
  readonly activeProjectId: string | null
  onSelectProject(projectId: string): void
  onCreateProject(): void
}

export function SidebarProjectList({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject
}: SidebarProjectListProps) {
  const { t } = useTranslation()

  return (
    <section>
      <div className="mb-1 flex items-center justify-between px-2">
        <SectionLabel>{t('sidebar.projects', 'Projects')}</SectionLabel>
        <Button variant="link" size="xs" onClick={onCreateProject} className="h-auto px-0 py-0">
          {t('sidebar.newProject', '+ New')}
        </Button>
      </div>
      {projects.length === 0 ? (
        <button
          type="button"
          onClick={onCreateProject}
          className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2.5 py-2 text-left text-xs text-muted-foreground transition hover:border-primary/40 hover:bg-sidebar-accent hover:text-foreground"
        >
          <FolderPlus className="size-3.5 shrink-0 text-brand-text" />
          <span>{t('sidebar.openFolders', 'Open 1..N folders as Project')}</span>
        </button>
      ) : (
        <ul className="space-y-0.5">
          {projects.map((project) => {
            const isActive = project.id === activeProjectId
            return (
              <li key={project.id}>
                <button
                  type="button"
                  onClick={() => onSelectProject(project.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] transition',
                    isActive
                      ? 'bg-brand-soft font-medium text-brand-text'
                      : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground'
                  )}
                >
                  <span className="truncate">{project.name}</span>
                  <span className="ml-2 shrink-0 text-[11px] opacity-75">
                    {project.repos.length}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
