import type { SupportedUiLocale } from '@cowoo/shared'
import en from './locales/en.json'

const catalogLoaders = {
  en: undefined,
  'zh-CN': () => import('./locales/zh-CN.json').then((catalog) => catalog.default),
  'zh-TW': () => import('./locales/zh-TW.json').then((catalog) => catalog.default)
} satisfies Record<SupportedUiLocale, (() => Promise<Record<string, unknown>>) | undefined>

export const desktopCatalogOptions = {
  englishResources: en,
  loadCatalog: (locale: SupportedUiLocale) => catalogLoaders[locale]?.()
}
