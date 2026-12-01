import { Menu, app, type MenuItemConstructorOptions } from 'electron'
import { translateMain } from '../i18n/main-i18n.js'

export interface AppMenuHandlers {
  onOpenSettings(): void
  onToggleSidebar(): void
}

export function registerAppMenu(handlers: AppMenuHandlers): void {
  const isMac = process.platform === 'darwin'

  const appSubmenu: MenuItemConstructorOptions[] = [
    { role: 'about', label: translateMain('menu.about', 'About Cowoo') },
    { type: 'separator' },
    {
      label: translateMain('menu.settings', 'Settings...'),
      accelerator: 'CmdOrCtrl+,',
      click: () => handlers.onOpenSettings()
    },
    { type: 'separator' },
    { role: 'services' },
    { type: 'separator' },
    { role: 'hide', label: translateMain('menu.hide', 'Hide Cowoo') },
    { role: 'hideOthers', label: translateMain('menu.hideOthers', 'Hide Others') },
    { role: 'unhide', label: translateMain('menu.unhide', 'Show All') },
    { type: 'separator' },
    { role: 'quit', label: translateMain('menu.quit', 'Quit Cowoo') }
  ]

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.getName(),
            submenu: appSubmenu
          }
        ]
      : [
          {
            label: 'File',
            submenu: [
              {
                label: translateMain('menu.settings', 'Settings...'),
                accelerator: 'CmdOrCtrl+,',
                click: () => handlers.onOpenSettings()
              },
              { type: 'separator' as const },
              { role: 'quit' as const }
            ]
          }
        ]),
    {
      label: translateMain('menu.edit', 'Edit'),
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },
    {
      label: translateMain('menu.view', 'View'),
      submenu: [
        {
          label: translateMain('menu.toggleSidebar', 'Toggle Sidebar'),
          accelerator: 'CmdOrCtrl+B',
          click: () => handlers.onToggleSidebar()
        },
        { type: 'separator' },
        { role: 'reload', label: translateMain('menu.reload', 'Reload') },
        { role: 'forceReload', label: translateMain('menu.forceReload', 'Force Reload') },
        {
          role: 'toggleDevTools',
          label: translateMain('menu.toggleDevTools', 'Toggle Developer Tools')
        }
      ]
    },
    {
      label: translateMain('menu.window', 'Window'),
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [{ type: 'separator' as const }, { role: 'front' as const }] : [{ role: 'close' as const }])
      ]
    }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
