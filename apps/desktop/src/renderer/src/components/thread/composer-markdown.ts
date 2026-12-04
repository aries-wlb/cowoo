import { Decoration, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'

const bold = Decoration.mark({ class: 'cm-composer-bold' })
const code = Decoration.mark({ class: 'cm-composer-code' })
const block = Decoration.line({ class: 'cm-composer-block' })
const blockFirst = Decoration.line({ class: 'cm-composer-block cm-composer-block-first' })
const blockLast = Decoration.line({ class: 'cm-composer-block cm-composer-block-last' })
const blockSingle = Decoration.line({
  class: 'cm-composer-block cm-composer-block-first cm-composer-block-last'
})
const fenceLine = Decoration.line({ class: 'cm-composer-fence' })
const list = Decoration.line({ class: 'cm-composer-list' })
const bullet = Decoration.mark({ class: 'cm-composer-bullet' })
const unorderedBullet = Decoration.mark({ class: 'cm-composer-unordered-bullet' })
const hidden = Decoration.replace({})

function decorations(view: EditorView) {
  const ranges: { from: number; to: number; decoration: Decoration }[] = []
  let closingLine = 0
  for (let n = 1; n <= view.state.doc.lines; n++) {
    const line = view.state.doc.line(n)
    if (closingLine && n === closingLine) {
      ranges.push({ from: line.from, to: line.from, decoration: fenceLine })
      closingLine = 0
      continue
    }
    if (closingLine) {
      const first = n > 1 && /^\s*```/.test(view.state.doc.line(n - 1).text)
      const last = n === closingLine - 1
      const decoration = first && last ? blockSingle : first ? blockFirst : last ? blockLast : block
      ranges.push({ from: line.from, to: line.from, decoration })
      continue
    }
    if (/^\s*```[^`]*$/.test(line.text)) {
      for (let next = n + 2; next <= view.state.doc.lines; next++) {
        if (/^\s*```\s*$/.test(view.state.doc.line(next).text)) {
          closingLine = next
          break
        }
      }
      if (closingLine) {
        ranges.push({ from: line.from, to: line.from, decoration: fenceLine })
        continue
      }
    }
    const item = /^( *)([-*+]|\d+\.)(?=\s)/.exec(line.text)
    if (item) {
      ranges.push({ from: line.from, to: line.from, decoration: list })
      const from = line.from + item[1]!.length
      ranges.push({
        from,
        to: from + item[2]!.length,
        decoration: /^\d/.test(item[2]!) ? bullet : unorderedBullet
      })
    }
    for (const match of line.text.matchAll(/(`[^`]+`|\*\*[^*]+\*\*)/g)) {
      const start = line.from + match.index
      const end = start + match[0].length
      const delimiter = match[0].startsWith('`') ? 1 : 2
      const selected = view.state.selection.ranges.some((r) => r.from <= end && r.to >= start)
      if (!selected) {
        ranges.push({ from: start, to: start + delimiter, decoration: hidden })
        ranges.push({ from: end - delimiter, to: end, decoration: hidden })
      }
      ranges.push({
        from: line.from + match.index,
        to: line.from + match.index + match[0].length,
        decoration: match[0].startsWith('`') ? code : bold
      })
    }
  }
  return Decoration.set(
    ranges.map(({ from, to, decoration }) => decoration.range(from, to)),
    true
  )
}

export const composerMarkdown = [
  ViewPlugin.fromClass(
    class {
      decorations: ReturnType<typeof decorations>
      constructor(view: EditorView) {
        this.decorations = decorations(view)
      }
      update(update: ViewUpdate) {
        if (update.docChanged || update.selectionSet) this.decorations = decorations(update.view)
      }
    },
    { decorations: (value) => value.decorations }
  ),
  EditorView.theme({
    '.cm-composer-bold': { fontWeight: '700' },
    '.cm-composer-code': {
      fontFamily: 'var(--code-font)',
      backgroundColor: 'var(--muted)',
      borderRadius: '3px'
    },
    '.cm-composer-block': {
      fontFamily: 'var(--code-font)',
      backgroundColor: 'var(--muted)',
      paddingLeft: '10px',
      paddingRight: '10px'
    },
    '.cm-composer-block-first': {
      borderTopLeftRadius: '8px',
      borderTopRightRadius: '8px',
      paddingTop: '6px'
    },
    '.cm-composer-block-last': {
      borderBottomLeftRadius: '8px',
      borderBottomRightRadius: '8px',
      paddingBottom: '6px'
    },
    '.cm-composer-fence': {
      height: '0',
      minHeight: '0',
      lineHeight: '0',
      fontSize: '0',
      padding: '0',
      overflow: 'hidden'
    },
    '.cm-composer-list': { paddingLeft: '8px' },
    '.cm-composer-bullet': { color: 'var(--muted-foreground)', fontWeight: '600' },
    '.cm-composer-unordered-bullet': { position: 'relative', color: 'transparent' },
    '.cm-composer-unordered-bullet::before': {
      content: '"•"',
      position: 'absolute',
      left: '0',
      color: 'var(--muted-foreground)',
      fontSize: '1.3em',
      lineHeight: '1',
      top: '50%',
      transform: 'translateY(-50%)'
    }
  })
]
