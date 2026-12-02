import { ENGINE_DISPLAY_NAMES } from '@cowoo/shared'
import { describe, expect, it } from 'vitest'
import { createCowooI18n } from '../../../../../packages/shared/src/i18n/cowoo-i18n-factory.js'
import { desktopCatalogOptions } from './desktop-catalogs.js'
import en from './locales/en.json'
import zhCN from './locales/zh-CN.json'
import zhTW from './locales/zh-TW.json'

const catalogEntries = (catalog: Record<string, Record<string, string>>) =>
  Object.entries(catalog)
    .flatMap(([group, entries]) =>
      Object.entries(entries).map(([key, value]) => ({
        key: `${group}.${key}`,
        placeholders: (value.match(/{{[^}]+}}/g) ?? []).toSorted()
      }))
    )
    .toSorted((a, b) => a.key.localeCompare(b.key))

describe('desktop translations', () => {
  it('uses the canonical English display name for every engine', () => {
    expect(en.engineNames).toEqual(ENGINE_DISPLAY_NAMES)
  })

  it.each([zhCN, zhTW])(
    'keeps translated keys and interpolation placeholders in sync',
    (catalog) => {
      expect(catalogEntries(catalog)).toEqual(catalogEntries(en))
    }
  )

  it.each([
    ['zh-Hans-CN', 'zh-CN', zhCN],
    ['zh-SG', 'zh-CN', zhCN],
    ['zh-Hant', 'zh-TW', zhTW],
    ['zh-TW', 'zh-TW', zhTW],
    ['zh-HK', 'zh-TW', zhTW],
    ['zh-MO', 'zh-TW', zhTW]
  ])('loads %s as %s and switches back to English', async (systemLocale, locale, catalog) => {
    const controller = createCowooI18n(desktopCatalogOptions)

    expect(await controller.setLanguage('system', systemLocale)).toBe(locale)
    expect(controller.translate('workspace.send', 'Send')).toBe(catalog.workspace.send)

    expect(await controller.setLanguage('en', systemLocale)).toBe('en')
    expect(controller.translate('workspace.send', 'Send')).toBe(en.workspace.send)
  })
})
