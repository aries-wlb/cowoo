import { createCowooI18n, type SupportedUiLocale, type UiLanguage } from '@cowoo/shared'
import { app } from 'electron'
import { desktopCatalogOptions } from '../../shared/i18n/desktop-catalogs.js'

const controller = createCowooI18n(desktopCatalogOptions)

export function translateMain(
  key: string,
  defaultValue: string,
  interpolation?: Record<string, unknown>
): string {
  return controller.translate(key, defaultValue, interpolation)
}

export async function setMainUiLanguage(language: UiLanguage): Promise<SupportedUiLocale> {
  return controller.setLanguage(language, app.getLocale())
}
