import { describe, expect, it } from 'vitest'
import { formatPickedElementContext } from './picked-element-formatter'

describe('formatPickedElementContext', () => {
  it('formats selector, source hint, text, and HTML snippet concisely', () => {
    const result = formatPickedElementContext({
      tabId: 'tab-1',
      pageUrl: 'http://localhost:3000/settings',
      pageTitle: 'Settings',
      selector: 'button.save-btn',
      tagName: 'button',
      textSnippet: 'Save changes',
      outerHtmlSnippet: '<button class="save-btn">Save changes</button>',
      boundingRect: { x: 10, y: 20, width: 120, height: 36 },
      computedStyles: { display: 'inline-flex' },
      sourceHint: {
        filePath: 'src/Settings.tsx',
        line: 42,
        componentName: 'SettingsForm'
      }
    })

    expect(result).toContain(
      '[Browser Element: `button.save-btn` on http://localhost:3000/settings]'
    )
    expect(result).toContain('Tag: `<button>` (120x36px)')
    expect(result).toContain('Source: `src/Settings.tsx:42` (SettingsForm)')
    expect(result).toContain('Text: "Save changes"')
    expect(result).toContain('<button class="save-btn">Save changes</button>')
  })
})
