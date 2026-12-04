/** Preserve offsets while excluding Markdown code from mention parsing. */
export function maskMarkdownCode(text: string): string {
  const lines = text.split('\n')
  let fence: { marker: string; length: number } | null = null
  return lines
    .map((line) => {
      const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
      if (fence) {
        if (
          marker &&
          marker[1]![0] === fence.marker &&
          marker[1]!.length >= fence.length &&
          !marker[2]!.trim()
        )
          fence = null
        return ' '.repeat(line.length)
      }
      if (marker && (marker[1]![0] !== '`' || !marker[2]!.includes('`'))) {
        fence = { marker: marker[1]![0]!, length: marker[1]!.length }
        return ' '.repeat(line.length)
      }
      return line.replace(/(`+)([^`]*?)\1(?!`)/g, (match) => ' '.repeat(match.length))
    })
    .join('\n')
}
