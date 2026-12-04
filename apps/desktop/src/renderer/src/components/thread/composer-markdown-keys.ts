import type { EditorView } from '@codemirror/view'

export function handleMarkdownKey(
  view: EditorView,
  key: string,
  shift: boolean,
  meta = false
): boolean {
  const { state } = view
  const selection = state.selection.main
  if (state.readOnly) return false
  const line = state.doc.lineAt(selection.head)
  let opening = 0
  for (let n = 1; n <= line.number; n++) {
    if (/^\s*```/.test(state.doc.line(n).text)) opening = opening ? 0 : n
  }
  if (!opening && meta) {
    const item = /^(\s*)([-*+]|\d+\.)(\s+)/.exec(line.text)
    const contentStart = line.from + (item?.[0].length ?? 0)
    const sameLine = selection.from >= line.from && selection.to <= line.to
    if (item && sameLine && selection.to >= contentStart) {
      if (key === 'ArrowLeft' && shift && selection.anchor >= contentStart) {
        view.dispatch({ selection: { anchor: selection.anchor, head: contentStart } })
        return true
      }
      if (key === 'Backspace' && !shift) {
        const from = selection.empty ? contentStart : Math.max(contentStart, selection.from)
        view.dispatch({ changes: { from, to: selection.to }, selection: { anchor: from } })
        return true
      }
    }
  }
  if (!selection.empty) return false
  if (key === 'Enter' && opening) {
    if (
      opening === line.number &&
      /^\s*```[^`]*$/.test(line.text) &&
      selection.head === line.to &&
      !Array.from(
        { length: state.doc.lines - line.number },
        (_, i) => state.doc.line(line.number + i + 1).text
      ).some((text) => /^\s*```\s*$/.test(text))
    ) {
      view.dispatch({
        changes: { from: selection.head, insert: '\n\n```' },
        selection: { anchor: selection.head + 1 }
      })
    } else {
      view.dispatch({
        changes: { from: selection.head, insert: '\n' },
        selection: { anchor: selection.head + 1 }
      })
    }
    return true
  }
  if (
    key === 'ArrowDown' &&
    opening &&
    selection.head === line.to &&
    line.number < state.doc.lines
  ) {
    const close = state.doc.line(line.number + 1)
    if (/^\s*```\s*$/.test(close.text)) {
      if (close.number === state.doc.lines)
        view.dispatch({
          changes: { from: close.to, insert: '\n' },
          selection: { anchor: close.to + 1 }
        })
      else view.dispatch({ selection: { anchor: state.doc.line(close.number + 1).from } })
      return true
    }
  }
  if (opening) return false
  const item = /^(\s*)([-*+]|\d+\.)(\s+)(.*)$/.exec(line.text)
  if (!item) return false
  if (key === 'Tab' && !item[4]!.trim()) {
    const indent = item[1]!
    const next = shift ? indent.slice(0, Math.max(0, indent.length - 4)) : indent + '    '
    view.dispatch({
      changes: { from: line.from, to: line.from + indent.length, insert: next },
      selection: { anchor: selection.head + next.length - indent.length }
    })
    return true
  }
  if (key === 'Enter' && shift && selection.head === line.to) {
    if (!item[4]!.trim()) {
      view.dispatch({ changes: { from: line.from, to: line.to, insert: '' } })
    } else {
      const marker = /^\d/.test(item[2]!) ? `${parseInt(item[2]!, 10) + 1}.` : item[2]
      const insert = `\n${item[1]}${marker} `
      view.dispatch({
        changes: { from: line.to, insert },
        selection: { anchor: line.to + insert.length }
      })
    }
    return true
  }
  return false
}
