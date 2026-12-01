import { createCowooI18n, type SupportedUiLocale, type UiLanguage } from '@cowoo/shared'
import { app } from 'electron'
import enCatalog from '../../shared/i18n/locales/en.json'

const controller = createCowooI18n({
  englishResources: enCatalog,
  loadCatalog: (locale) =>
    locale === 'zh-CN'
      ? import('../../shared/i18n/locales/zh-CN.json').then((catalog) => catalog.default)
      : undefined
})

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
