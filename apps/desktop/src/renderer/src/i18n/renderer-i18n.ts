import { createCowooI18n, type SupportedUiLocale, type UiLanguage } from '@cowoo/shared'
import { initReactI18next } from 'react-i18next'
import enCatalog from '../../../shared/i18n/locales/en.json'

const controller = createCowooI18n({
  englishResources: enCatalog,
  loadCatalog: (locale) =>
    locale === 'zh-CN'
      ? import('../../../shared/i18n/locales/zh-CN.json').then((catalog) => catalog.default)
      : undefined,
  modules: [initReactI18next],
  initOptions: {
    react: {
      useSuspense: false
    }
  }
})

export const rendererI18n = controller.i18n

export async function setRendererUiLanguage(language: UiLanguage): Promise<SupportedUiLocale> {
  const locale = await controller.setLanguage(language, navigator.language)
  document.documentElement.lang = locale
  await window.cowooDesktop?.setLanguage(locale)
  return locale
}
