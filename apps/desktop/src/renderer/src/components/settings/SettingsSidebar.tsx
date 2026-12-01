import { ArrowLeft, Cpu, SlidersHorizontal } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { SectionLabel } from '@/components/ui/section-label'
import { cn } from '@/lib/class-names'

export type SettingsSectionId = 'general' | 'engines'

interface SettingsSidebarProps {
  readonly activeSection: SettingsSectionId
  onSelectSection(section: SettingsSectionId): void
  onBack(): void
}

export function SettingsSidebar({
  activeSection,
  onSelectSection,
  onBack
}: SettingsSidebarProps) {
  const { t } = useTranslation()

  const items: ReadonlyArray<{ id: SettingsSectionId; label: string; icon: typeof Cpu }> = [
    { id: 'general', label: t('settings.general', 'General'), icon: SlidersHorizontal },
    { id: 'engines', label: t('settings.enginesNav', 'Engines'), icon: Cpu }
  ]

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-border bg-sidebar text-sidebar-foreground">
      <div className="titlebar-drag flex items-center pr-2">
        <div className="traffic-light-pad" />
        <Button
          variant="ghost-sidebar"
          size="xs"
          onClick={onBack}
          className="titlebar-no-drag px-2 text-xs"
        >
          <ArrowLeft className="size-3.5" />
          <span>{t('settings.back', 'Back')}</span>
        </Button>
      </div>

      <nav className="flex-1 space-y-1 px-2.5 py-3">
        <div className="mb-1.5 px-2">
          <SectionLabel>{t('settings.title', 'Settings')}</SectionLabel>
        </div>
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectSection(id)}
            className={cn(
              'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition',
              activeSection === id
                ? 'bg-brand-soft font-medium text-brand-text'
                : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </aside>
  )
}
