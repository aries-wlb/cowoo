import { createCowooI18n, type SupportedUiLocale, type UiLanguage } from '@cowoo/shared'
import { initReactI18next } from 'react-i18next'
import { desktopCatalogOptions } from '../../../shared/i18n/desktop-catalogs.js'

const controller = createCowooI18n({
  ...desktopCatalogOptions,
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
