import { describe, expect, it } from 'vitest'
import { createCowooI18n } from '../../../../../packages/shared/src/i18n/cowoo-i18n-factory.js'
import en from './locales/en.json'
import zhCN from './locales/zh-CN.json'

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
  it('keeps English and Simplified Chinese keys and interpolation placeholders in sync', () => {
    expect(catalogEntries(zhCN)).toEqual(catalogEntries(en))
  })

  it('loads Simplified Chinese for the system locale and switches back to English', async () => {
    const controller = createCowooI18n({
      englishResources: en,
      loadCatalog: async () => zhCN
    })

    expect(await controller.setLanguage('system', 'zh-Hans-CN')).toBe('zh-CN')
    expect(controller.translate('workspace.send', 'Send')).toBe(zhCN.workspace.send)

    expect(await controller.setLanguage('en', 'zh-CN')).toBe('en')
    expect(controller.translate('workspace.send', 'Send')).toBe(en.workspace.send)
  })
})
