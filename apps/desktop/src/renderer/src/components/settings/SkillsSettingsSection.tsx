import type { SkillCatalogEntry } from '@cowoo/shared'
import { RefreshCw, Sparkles } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/class-names'
import { daemonFetch } from '@/lib/daemon-client'
import { useWorkspaceStore } from '@/state/workspace-store'
import { SettingsSection } from './SettingsGroup'
import { SkillDetailDialog } from './SkillDetailDialog'

const GLOBAL_TAB = 'global'

export function SkillsSettingsSection() {
  const { t } = useTranslation()
  const daemon = useWorkspaceStore((s) => s.daemon)
  const projects = useWorkspaceStore((s) => s.projects)
  const [activeTab, setActiveTab] = useState<string>(GLOBAL_TAB)
  const [list, setList] = useState<{
    readonly skills: SkillCatalogEntry[]
    readonly loading: boolean
    readonly error: string | null
  }>({ skills: [], loading: false, error: null })
  const [togglingPath, setTogglingPath] = useState<string | null>(null)
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  const resolvedTab =
    activeTab === GLOBAL_TAB || projects.some((p) => p.id === activeTab) ? activeTab : GLOBAL_TAB

  useEffect(() => {
    if (!daemon) return
    const abort = new AbortController()
    setList((prev) => ({ ...prev, loading: true, error: null }))
    const params =
      resolvedTab === GLOBAL_TAB
        ? new URLSearchParams({ scope: 'user' })
        : new URLSearchParams({ projectId: resolvedTab, scope: 'workspace' })

    void daemonFetch<SkillCatalogEntry[]>(daemon, `/api/settings/skills?${params}`, {
      signal: abort.signal
    })
      .then((entries) => {
        if (!abort.signal.aborted) {
          setList({
            skills: entries.map((item) => ({ ...item, enabled: item.enabled ?? true })),
            loading: false,
            error: null
          })
        }
      })
      .catch((err) => {
        if (abort.signal.aborted) return
        setList((prev) => ({
          ...prev,
          loading: false,
          error:
            err instanceof Error
              ? err.message
              : t('settings.skillsLoadError', 'Failed to load skills')
        }))
      })
    return () => abort.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- avoid re-fetching when i18n t ref updates
  }, [daemon, resolvedTab, reloadNonce])

  const handleToggle = useCallback(
    async (path: string, enabled: boolean) => {
      if (!daemon) return
      setTogglingPath(path)
      const updateSkill = (nextEnabled: boolean) =>
        setList((prev) => ({
          ...prev,
          skills: prev.skills.map((item) =>
            item.path === path ? { ...item, enabled: nextEnabled } : item
          )
        }))
      updateSkill(enabled)
      try {
        await daemonFetch<{ path: string; enabled: boolean }>(daemon, '/api/settings/skills', {
          method: 'PATCH',
          body: JSON.stringify({ path, enabled })
        })
      } catch {
        updateSkill(!enabled)
      } finally {
        setTogglingPath((current) => (current === path ? null : current))
      }
    },
    [daemon]
  )

  const selectedSkill = selectedPath
    ? (list.skills.find((item) => item.path === selectedPath) ?? null)
    : null

  return (
    <SettingsSection
      title={t('settings.skillsNav', 'Skills')}
      headerAction={
        <Button
          variant="secondary"
          size="sm"
          disabled={list.loading}
          onClick={() => setReloadNonce((n) => n + 1)}
        >
          <RefreshCw className={cn('size-3.5', list.loading && 'animate-spin')} />
          <span>{t('settings.refreshClis', 'Refresh')}</span>
        </Button>
      }
    >
      <Tabs.Root value={resolvedTab} onValueChange={setActiveTab} className="space-y-4">
        <Tabs.List
          aria-label={t('settings.skillsScopeTabs', 'Skill scope')}
          className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]"
        >
          <Tabs.Trigger
            value={GLOBAL_TAB}
            className="shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground data-[state=active]:bg-brand-soft data-[state=active]:font-semibold data-[state=active]:text-brand-text"
          >
            {t('settings.skillsGlobalTab', 'Global')}
          </Tabs.Trigger>
          {projects.map((project) => (
            <Tabs.Trigger
              key={project.id}
              value={project.id}
              className="max-w-44 shrink-0 truncate rounded-lg px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition hover:bg-accent hover:text-foreground data-[state=active]:bg-brand-soft data-[state=active]:font-semibold data-[state=active]:text-brand-text"
            >
              {project.name}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        {list.error && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {list.error}
          </div>
        )}

        {!list.error && list.loading && list.skills.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t('files.loading', 'Loading…')}
          </p>
        )}

        {!list.error && !list.loading && list.skills.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-6 py-12 text-center">
            <Sparkles className="mb-2.5 size-6 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">
              {t('settings.skillsEmptyTitle', 'No skills found')}
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              {resolvedTab === GLOBAL_TAB
                ? t(
                    'settings.skillsEmptyGlobal',
                    'Add SKILL.md folders under ~/.agents/skills, ~/.claude/skills, or ~/.codex/skills.'
                  )
                : t(
                    'settings.skillsEmptyProject',
                    'Add SKILL.md folders under .agents/skills, .claude/skills, or .codex/skills inside this project.'
                  )}
            </p>
          </div>
        )}

        {list.skills.length > 0 && (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {list.skills.map((skill) => (
              <div
                key={skill.path}
                className="flex items-center justify-between gap-4 px-4 py-3.5 transition hover:bg-muted/40"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPath(skill.path)}
                  className="min-w-0 flex-1 text-left outline-none focus-visible:underline"
                >
                  <div className="truncate text-sm font-medium text-foreground">{skill.name}</div>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {skill.description || t('settings.skillsNoDescription', 'No description')}
                  </p>
                </button>
                <Switch
                  aria-label={t('settings.skillsToggleItem', {
                    name: skill.name,
                    defaultValue: 'Toggle {{name}}'
                  })}
                  checked={skill.enabled}
                  disabled={togglingPath === skill.path}
                  onCheckedChange={(checked) => void handleToggle(skill.path, checked)}
                />
              </div>
            ))}
          </div>
        )}
      </Tabs.Root>

      <SkillDetailDialog
        skill={selectedSkill}
        projectId={resolvedTab === GLOBAL_TAB ? null : resolvedTab}
        toggling={selectedSkill !== null && togglingPath === selectedSkill.path}
        onToggle={(path, enabled) => void handleToggle(path, enabled)}
        onClose={() => setSelectedPath(null)}
      />
    </SettingsSection>
  )
}
