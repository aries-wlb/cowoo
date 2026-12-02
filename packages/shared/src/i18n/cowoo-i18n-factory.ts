import i18next, { type InitOptions, type Module, type i18n as I18nInstance } from 'i18next'
import {
  DEFAULT_UI_LOCALE,
  resolveUiLocale,
  type SupportedUiLocale,
  type UiLanguage
} from './ui-locale.js'

export interface CreateCowooI18nOptions {
  readonly englishResources: Record<string, unknown>
  readonly loadCatalog?: (locale: SupportedUiLocale) => Promise<Record<string, unknown>> | undefined
  readonly modules?: readonly Module[]
  readonly initOptions?: InitOptions
}

export interface CowooI18nController {
  readonly i18n: I18nInstance
  translate(key: string, defaultValue: string, interpolation?: Record<string, unknown>): string
  setLanguage(language: UiLanguage, systemLocale?: string | null): Promise<SupportedUiLocale>
}

export function createCowooI18n(options: CreateCowooI18nOptions): CowooI18nController {
  const instance = i18next.createInstance()
  for (const mod of options.modules ?? []) {
    instance.use(mod)
  }

  // Synchronous initialization guarantees menus and initial render never flash raw keys.
  void instance.init({
    lng: DEFAULT_UI_LOCALE,
    fallbackLng: DEFAULT_UI_LOCALE,
    defaultNS: 'translation',
    ns: ['translation'],
    resources: {
      [DEFAULT_UI_LOCALE]: {
        translation: options.englishResources
      }
    },
    interpolation: {
      escapeValue: false
    },
    initAsync: false,
    ...options.initOptions
  })

  return {
    i18n: instance,
    translate(key, defaultValue, interpolation) {
      return instance.t(key, { defaultValue, ...interpolation })
    },
    async setLanguage(language, systemLocale) {
      const target = resolveUiLocale(language, systemLocale)
      if (target !== DEFAULT_UI_LOCALE && !instance.hasResourceBundle(target, 'translation')) {
        const catalog = await options.loadCatalog?.(target)
        if (catalog) {
          instance.addResourceBundle(target, 'translation', catalog, true, true)
        }
      }
      if (instance.language !== target) {
        await instance.changeLanguage(target)
      }
      return target
    }
  }
}
