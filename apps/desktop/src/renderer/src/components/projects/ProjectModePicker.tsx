import type { WorkspaceMode } from '@cowoo/shared'
import { Folder, GitBranch } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FormField } from '@/components/ui/form-field'
import { cn } from '@/lib/class-names'

interface ProjectModePickerProps {
  readonly value: WorkspaceMode
  onChange(mode: WorkspaceMode): void
}

export function ProjectModePicker({ value, onChange }: ProjectModePickerProps) {
  const { t } = useTranslation()

  return (
    <FormField label={t('project.modeLabel', 'Default Workspace Mode')}>
      <div className="grid grid-cols-2 gap-2.5">
        {(['local', 'worktree'] as const).map((mode) => {
          const selected = value === mode
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChange(mode)}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-left transition',
                selected
                  ? 'border-primary bg-brand-soft/60 text-foreground'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent'
              )}
            >
              <div className="flex items-center gap-1.5 text-[13px] font-semibold capitalize text-foreground">
                {mode === 'worktree' ? (
                  <GitBranch className="size-3.5 text-brand-text" />
                ) : (
                  <Folder className="size-3.5 text-brand-text" />
                )}
                {mode === 'local'
                  ? t('project.modeLocal', 'Local')
                  : t('project.modeWorktree', 'Worktree')}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                {mode === 'local'
                  ? t('project.modeLocalDesc', 'Agents work directly in your linked folder.')
                  : t('project.modeWorktreeDesc', 'Isolate Git repos in per-thread worktrees.')}
              </p>
            </button>
          )
        })}
      </div>
    </FormField>
  )
}
