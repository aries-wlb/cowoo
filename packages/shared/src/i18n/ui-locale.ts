import { z } from 'zod'

export const DEFAULT_UI_LOCALE = 'en' as const
export const SUPPORTED_UI_LOCALES = ['en', 'zh-CN'] as const

export const SupportedUiLocaleSchema = z.enum(SUPPORTED_UI_LOCALES)
export type SupportedUiLocale = z.infer<typeof SupportedUiLocaleSchema>

export const UI_LANGUAGE_SYSTEM = 'system' as const
export const UiLanguageSchema = z.union([z.literal(UI_LANGUAGE_SYSTEM), SupportedUiLocaleSchema])
export type UiLanguage = z.infer<typeof UiLanguageSchema>

export const ThemePreferenceSchema = z.enum(['system', 'light', 'dark'])
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>

export function resolveUiLocale(
  language: UiLanguage,
  systemLocale?: string | null
): SupportedUiLocale {
  const candidate = language === UI_LANGUAGE_SYSTEM ? (systemLocale ?? DEFAULT_UI_LOCALE) : language
  const normalized = candidate.trim().toLowerCase()
  if (/^zh(?:-(?:hans(?:-[a-z]+)?|sg|my))?$/.test(normalized)) {
    return 'zh-CN'
  }
  for (const locale of SUPPORTED_UI_LOCALES) {
    if (normalized === locale.toLowerCase() || normalized.startsWith(`${locale.toLowerCase()}-`)) {
      return locale
    }
  }
  return DEFAULT_UI_LOCALE
}
