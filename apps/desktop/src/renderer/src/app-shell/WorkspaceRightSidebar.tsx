import { FloatingFileTree } from '@/components/files/FloatingFileTree'
import { WorkspaceFilePanel } from '@/components/files/WorkspaceFilePanel'
import { FileText, FileDiff, PanelRightClose, Plus, SlidersHorizontal, X } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { memo, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentProfilePanel } from '@/components/agents/AgentProfilePanel'
import { GitDiffDrawer } from '@/components/thread/GitDiffDrawer'
import { Button } from '@/components/ui/button'
import { useUiShellStore } from '@/state/ui-shell-store'
import { useWorkspaceStore } from '@/state/workspace-store'
import { toolTabId, type WorkspaceToolTab } from '@/state/workspace-tool-tabs'
import { useSidebarResize } from './use-sidebar-resize'
import { WorkspaceToolsHome } from './WorkspaceToolsHome'

const ToolTab = memo(function ToolTab({ tab }: { tab: WorkspaceToolTab }) {
  const { t } = useTranslation()
  const name = useWorkspaceStore((s) =>
    tab.kind === 'profile'
      ? s.agentsByProject[tab.projectId]?.find((a) => a.id === tab.agentId)?.name
      : tab.kind === 'changes'
        ? s.threadsByProject[tab.projectId]?.find((thread) => thread.id === tab.threadId)?.title
        : tab.path.split(/[\\/]/).pop()
  )
  const label = tab.kind === 'changes' ? t('diff.title') : (name ?? t('sidebar.addAgent'))
  const title =
    tab.kind === 'file' ? tab.path : tab.kind === 'changes' && name ? `${label} · ${name}` : label
  const id = toolTabId(tab)
  const preview = tab.kind === 'file' && !tab.pinned
  const pin = () => useUiShellStore.getState().updateFileTab(id, { pinned: true })
  const active = useUiShellStore((s) => s.activeToolTab === id)
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return (
    <div className="group flex shrink-0 items-center rounded-md pr-0.5 text-muted-foreground has-[[data-state=active]]:bg-muted has-[[data-state=active]]:text-foreground">
      <Tabs.Trigger asChild value={id}>
        <Button
          ref={ref}
          variant="ghost"
          size="sm"
          title={title}
          onDoubleClick={preview ? pin : undefined}
          onKeyDown={(e) => {
            if (preview && e.key === 'Enter') pin()
          }}
          className={`max-w-36 gap-1.5 px-2 ${preview ? 'italic [app-region:no-drag]' : '[app-region:drag] data-[state=inactive]:[app-region:no-drag]'}`}
        >
          {tab.kind === 'file' ? (
            <FileText />
          ) : tab.kind === 'changes' ? (
            <FileDiff />
          ) : (
            <SlidersHorizontal />
          )}
          <span className="truncate">
            {tab.kind === 'file' && tab.dirty ? `• ${label}` : label}
          </span>
        </Button>
      </Tabs.Trigger>
      <Button
        className="titlebar-no-drag"
        size="icon-xs"
        variant="ghost"
        aria-label={t('sidebar.closeTab', { name: title })}
        onClick={() => {
          if (tab.kind !== 'file' || !tab.dirty || window.confirm(t('files.discard')))
            useUiShellStore.getState().closeTool(id)
        }}
      >
        <X className="size-3" />
      </Button>
    </div>
  )
})

export function WorkspaceRightSidebar() {
  const { t } = useTranslation()
  const tabs = useUiShellStore((s) => s.toolTabs)
  const active = useUiShellStore((s) => s.activeToolTab)
  const open = useUiShellStore((s) => s.rightSidebarOpen)
  const { width, isResizing, startResize, resize } = useSidebarResize('right')
  const current = tabs.find((tab) => toolTabId(tab) === active)
  const panelWidth = width
  const select = useUiShellStore((s) => s.selectToolTab)
  return (
    <aside
      id="workspace-right-sidebar"
      inert={!open}
      aria-hidden={!open}
      style={{ width: open ? panelWidth : 0, minWidth: open ? 280 : 0 }}
      data-resizing={isResizing}
      data-open={open}
      className="relative min-w-0 overflow-clip opacity-0 transition-[width,opacity] duration-200 ease-out data-[resizing=true]:transition-none data-[open=true]:opacity-100 motion-reduce:transition-none"
    >
      <Tabs.Root
        value={active}
        onValueChange={select}
        className="flex h-full w-full flex-col bg-background before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:z-10 before:w-px before:origin-left before:bg-border/70 [@media(min-resolution:2dppx)]:before:scale-x-50"
      >
        <div className="titlebar-drag flex items-center gap-1 border-b border-border bg-background px-1.5">
          <Tabs.List
            aria-label={t('sidebar.tools')}
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [app-region:drag] [scrollbar-width:none]"
          >
            {tabs.length > 0 && (
              <Tabs.Trigger value="home" asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title={t('sidebar.newTab')}
                  aria-label={t('sidebar.newTab')}
                  className="titlebar-no-drag shrink-0 data-[state=active]:bg-muted"
                >
                  <Plus />
                </Button>
              </Tabs.Trigger>
            )}
            {tabs.map((tab) => (
              <ToolTab key={toolTabId(tab)} tab={tab} />
            ))}
          </Tabs.List>
          <FloatingFileTree file={current?.kind === 'file' ? current : undefined} />
          <Button
            variant="ghost"
            size="icon-sm"
            className="titlebar-no-drag"
            aria-label={t('sidebar.collapseRight')}
            title={t('sidebar.collapseRight')}
            aria-expanded={open}
            aria-controls="workspace-right-sidebar"
            onClick={() => useUiShellStore.getState().toggleRightSidebar()}
          >
            <PanelRightClose />
          </Button>
        </div>
        <Tabs.Content value="home" className="min-h-0 flex-1 overflow-auto">
          <WorkspaceToolsHome />
        </Tabs.Content>
        {tabs.map((tab) => {
          const id = toolTabId(tab)
          return (
            <Tabs.Content
              key={id}
              value={id}
              forceMount
              className="min-h-0 flex-1 overflow-auto bg-background data-[state=inactive]:hidden"
            >
              {tab.kind === 'file' ? (
                <WorkspaceFilePanel tab={tab} />
              ) : tab.kind === 'profile' ? (
                <AgentProfilePanel projectId={tab.projectId} agentId={tab.agentId} />
              ) : (
                <GitDiffDrawer
                  projectId={tab.projectId}
                  threadId={tab.threadId}
                  open={open && active === id}
                />
              )}
            </Tabs.Content>
          )
        })}
      </Tabs.Root>
      {open && (
        <div
          role="separator"
          tabIndex={0}
          aria-label={t('sidebar.resizeRight')}
          aria-orientation="vertical"
          aria-valuemin={280}
          aria-valuenow={width}
          onMouseDown={startResize}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            resize(
              event.currentTarget.parentElement!.getBoundingClientRect().width +
                (event.key === 'ArrowLeft' ? 16 : -16)
            )
          }}
          className="titlebar-no-drag absolute inset-y-0 left-0 z-20 w-1.5 cursor-col-resize focus-visible:bg-brand-soft"
        />
      )}
    </aside>
  )
}
