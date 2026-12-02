import { z } from 'zod'

export const DEFAULT_UI_LOCALE = 'en' as const
export const SUPPORTED_UI_LOCALES = [
  'en',
  'zh-CN',
  'zh-TW',
  'ja',
  'ko',
  'ru',
  'es',
  'id',
  'th'
] as const

export const SupportedUiLocaleSchema = z.enum(SUPPORTED_UI_LOCALES)
export type SupportedUiLocale = z.infer<typeof SupportedUiLocaleSchema>

export const UI_LANGUAGE_SYSTEM = 'system' as const
export const UiLanguageSchema = z.union([z.literal(UI_LANGUAGE_SYSTEM), SupportedUiLocaleSchema])
export type UiLanguage = z.infer<typeof UiLanguageSchema>

export const ThemePreferenceSchema = z.enum(['system', 'light', 'dark'])
export type ThemePreference = z.infer<typeof ThemePreferenceSchema>

const CHINESE_SCRIPT_LOCALES = new Map<string, SupportedUiLocale>([
  ['hans', 'zh-CN'],
  ['hant', 'zh-TW']
])
const CHINESE_REGION_LOCALES = new Map<string, SupportedUiLocale>([
  ['hk', 'zh-TW'],
  ['mo', 'zh-TW'],
  ['tw', 'zh-TW']
])

export function resolveUiLocale(
  language: UiLanguage,
  systemLocale?: string | null
): SupportedUiLocale {
  if (language !== UI_LANGUAGE_SYSTEM) {
    return language
  }
  const [base, variant = ''] = systemLocale?.trim().toLowerCase().split(/[-_]/) ?? []
  if (base === 'zh') {
    return CHINESE_SCRIPT_LOCALES.get(variant) ?? CHINESE_REGION_LOCALES.get(variant) ?? 'zh-CN'
  }
  return SupportedUiLocaleSchema.safeParse(base).data ?? DEFAULT_UI_LOCALE
}
