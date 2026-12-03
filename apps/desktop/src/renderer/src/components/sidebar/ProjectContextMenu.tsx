import type { Project } from '@cowoo/shared'
import { Archive, Pencil, Settings2, Trash2 } from 'lucide-react'
import { ContextMenu } from 'radix-ui'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { ProjectActionDialog, type ProjectAction } from '@/components/projects/ProjectActionDialog'
import { useUiShellStore } from '@/state/ui-shell-store'
import { cn } from '@/lib/class-names'

export function ProjectContextMenu({
  project,
  children
}: {
  project: Project
  children: ReactElement
}) {
  const { t } = useTranslation()
  const [action, setAction] = useState<ProjectAction | null>(null)
  const items = [
    ['edit', Settings2],
    ['rename', Pencil],
    ['archive', Archive],
    ['delete', Trash2]
  ] as const
  return (
    <>
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Content
            collisionPadding={8}
            className="z-50 min-w-36 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl"
          >
            {items.map(([id, Icon]) => (
              <ContextMenu.Item
                key={id}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] outline-none data-[highlighted]:bg-accent',
                  id === 'delete' && 'text-destructive data-[highlighted]:bg-destructive/10'
                )}
                onSelect={() =>
                  id === 'edit'
                    ? useUiShellStore.getState().openEditProject(project.id)
                    : setAction(id)
                }
              >
                <Icon className="size-3.5" />
                {t(id === 'edit' ? 'sidebar.editProject' : `project.${id}`)}
              </ContextMenu.Item>
            ))}
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
      {action && (
        <ProjectActionDialog action={action} project={project} onClose={() => setAction(null)} />
      )}
    </>
  )
}
