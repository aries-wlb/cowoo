import { BrowserPanel } from '@/components/browser/BrowserPanel'
import { FILE_TREE_PINNED_KEY, FloatingFileTree } from '@/components/files/FloatingFileTree'
import { WorkspaceFilePanel } from '@/components/files/WorkspaceFilePanel'
import { FloatingGitChanges } from '@/components/git-review/FloatingGitChanges'
import { GitDiffTabPanel } from '@/components/git-review/GitDiffTabPanel'
import { PanelRightClose, Plus } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { GitDiffDrawer } from '@/components/thread/GitDiffDrawer'
import { Button } from '@/components/ui/button'
import { useUiShellStore } from '@/state/ui-shell-store'
import { toolTabId } from '@/state/workspace-tool-tabs'
import { useSidebarResize } from './use-sidebar-resize'
import { WorkspaceToolsHome } from './WorkspaceToolsHome'
import { WorkspaceToolTabItem } from './WorkspaceToolTabItem'

export function WorkspaceRightSidebar() {
  const { t } = useTranslation()
  const tabs = useUiShellStore((s) => s.toolTabs)
  const active = useUiShellStore((s) => s.activeToolTab)
  const open = useUiShellStore((s) => s.rightSidebarOpen)
  const overlayOccluded = useUiShellStore(
    (s) => s.settingsOpen || s.welcomeOpen || s.projectEditor !== null || s.agentEditor !== null
  )
  const { width, isResizing, startResize, resize } = useSidebarResize('right')
  const current = tabs.find((tab) => toolTabId(tab) === active)
  const panelWidth = width
  const [fileTreeOpen, setFileTreeOpen] = useState<boolean | null>(() =>
    localStorage.getItem(FILE_TREE_PINNED_KEY) === 'true' ? true : null
  )
  const changesOpen = useUiShellStore((s) => s.changesDrawerOpen)
  const setChangesOpen = useUiShellStore((s) => s.setChangesDrawerOpen)
  const fileTreeOpener = useRef<HTMLButtonElement>(null)
  const changesOpener = useRef<HTMLButtonElement>(null)
  const select = useUiShellStore((s) => s.selectToolTab)
  const handleFileTreeChange = (next: boolean) => {
    setFileTreeOpen(next)
    if (next) setChangesOpen(false)
  }
  const handleChangesChange = (next: boolean) => {
    setChangesOpen(next)
    if (next) setFileTreeOpen(false)
  }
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
        className="flex h-full w-full flex-col border-l border-border bg-background"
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
              <WorkspaceToolTabItem key={toolTabId(tab)} tab={tab} />
            ))}
          </Tabs.List>
          <FloatingGitChanges
            activeDiff={current?.kind === 'git-diff' ? current : undefined}
            open={changesOpen}
            onOpenChange={handleChangesChange}
            opener={changesOpener}
          />
          <FloatingFileTree
            file={current?.kind === 'file' ? current : undefined}
            open={fileTreeOpen}
            onOpenChange={handleFileTreeChange}
            opener={fileTreeOpener}
          />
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
        <Tabs.Content value="home" className="min-h-0 flex-1 overflow-auto outline-none">
          <WorkspaceToolsHome
            fileTreeOpen={fileTreeOpen === true}
            changesOpen={changesOpen === true}
            onOpenFiles={(button) => {
              fileTreeOpener.current = button
              handleFileTreeChange(true)
            }}
            onOpenChanges={(button) => {
              changesOpener.current = button
              handleChangesChange(true)
            }}
          />
        </Tabs.Content>
        {tabs.map((tab) => {
          const id = toolTabId(tab)
          return (
            <Tabs.Content
              key={id}
              value={id}
              forceMount
              className="min-h-0 flex-1 overflow-auto bg-background outline-none data-[state=inactive]:hidden"
            >
              {tab.kind === 'file' ? (
                <WorkspaceFilePanel tab={tab} />
              ) : tab.kind === 'git-diff' ? (
                <GitDiffTabPanel tab={tab} active={open && active === id} />
              ) : tab.kind === 'browser' ? (
                <BrowserPanel
                  tab={tab}
                  active={open && active === id}
                  occluded={
                    overlayOccluded || fileTreeOpen === true || changesOpen === true || isResizing
                  }
                />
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
          className="titlebar-no-drag absolute inset-y-0 left-0 z-40 w-1.5 cursor-col-resize hover:bg-brand-soft focus-visible:bg-brand-soft"
        />
      )}
    </aside>
  )
}
