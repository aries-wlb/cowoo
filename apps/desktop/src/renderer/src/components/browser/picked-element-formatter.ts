import type { PickedBrowserElement } from '@cowoo/shared'

export function formatPickedElementContext(element: PickedBrowserElement): string {
  const lines = [
    `[Browser Element: \`${element.selector}\` on ${element.pageUrl}]`,
    `Tag: \`<${element.tagName}>\` (${element.boundingRect.width}x${element.boundingRect.height}px)`
  ]
  if (element.sourceHint?.filePath) {
    const location = element.sourceHint.line
      ? `${element.sourceHint.filePath}:${element.sourceHint.line}`
      : element.sourceHint.filePath
    const comp = element.sourceHint.componentName ? ` (${element.sourceHint.componentName})` : ''
    lines.push(`Source: \`${location}\`${comp}`)
  }
  if (element.textSnippet) {
    lines.push(`Text: "${element.textSnippet.slice(0, 160)}"`)
  }
  if (element.outerHtmlSnippet) {
    lines.push('```html', element.outerHtmlSnippet.slice(0, 600), '```')
  }
  return lines.join('\n')
}
