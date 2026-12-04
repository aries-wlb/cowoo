import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { Compartment, EditorState, StateEffect, StateField } from '@codemirror/state'
import { LanguageDescription } from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { oneDark } from '@codemirror/theme-one-dark'
import {
  defaultSettingsGithubDark,
  githubDarkInit,
  githubLight
} from '@uiw/codemirror-theme-github'
import { Decoration, EditorView, keymap, lineNumbers, type DecorationSet } from '@codemirror/view'
import { useEffect, useRef, type RefObject } from 'react'
import type { FilePreview } from '@cowoo/shared'

const githubDark = githubDarkInit({
  settings: { gutterBackground: defaultSettingsGithubDark.background }
})

const editorTheme = EditorView.theme({
  '&': { height: '100%', fontSize: 'var(--code-size)' },
  '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--code-font)', lineHeight: '1.6' },
  '.cm-lineNumbers .cm-gutterElement': { opacity: '0.78' },
  '.cm-content': { padding: '8px 0', cursor: 'text', userSelect: 'text' },
  '.cm-linked-line': { backgroundColor: 'color-mix(in oklch, var(--brand) 24%, transparent)' }
})

const setLinkedLine = StateEffect.define<number | null>()
const linkedLine = Decoration.line({ class: 'cm-linked-line' })
const linkedLineHighlight = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(highlight, transaction) {
    const effect = transaction.effects.find((item) => item.is(setLinkedLine))
    if (!effect) return highlight.map(transaction.changes)
    return effect.value == null ? Decoration.none : Decoration.set(linkedLine.range(effect.value))
  },
  provide: (field) => EditorView.decorations.from(field)
})

export interface FileEditorSession {
  initial: string
  text: () => string
  change: () => void
  save: () => void
}
export default function FileCodePreview({
  file,
  line,
  lineRequest,
  session
}: {
  file: FilePreview
  line?: number
  lineRequest?: number
  session: RefObject<FileEditorSession>
}) {
  const parent = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  useEffect(() => {
    if (!parent.current) return
    const language = new Compartment(),
      colors = new Compartment()
    const highlighting = () => {
      const root = document.documentElement
      switch (root.dataset.codeTheme) {
        case 'githubLight':
          return githubLight
        case 'githubDark':
          return githubDark
        case 'oneDark':
          return oneDark
        default:
          return root.classList.contains('dark') ? githubDark : githubLight
      }
    }
    const view = new EditorView({
      parent: parent.current,
      doc: session.current.initial,
      extensions: [
        ...(file.content.includes('\r\n') ? [EditorState.lineSeparator.of('\r\n')] : []),
        history(),
        keymap.of([
          {
            key: 'Mod-s',
            run: () => {
              session.current.save()
              return true
            }
          },
          ...defaultKeymap,
          ...historyKeymap
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) session.current.change()
        }),
        EditorView.contentAttributes.of({ tabindex: '0', 'aria-label': file.path }),
        lineNumbers(),
        linkedLineHighlight,
        editorTheme,
        language.of([]),
        colors.of(highlighting())
      ]
    })
    session.current.text = () => view.state.sliceDoc()
    editor.current = view
    const description = LanguageDescription.matchFilename(
      languages,
      file.path.split(/[\\/]/).pop() ?? ''
    )
    void description
      ?.load()
      .then((support) => {
        if (editor.current === view) view.dispatch({ effects: language.reconfigure(support) })
      })
      .catch(() => {
        /* Plain text remains available if a language chunk fails to load. */
      })
    const observer = new MutationObserver(() =>
      view.dispatch({ effects: colors.reconfigure(highlighting()) })
    )
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-code-theme']
    })
    return () => {
      observer.disconnect()
      editor.current = null
      session.current.initial = view.state.sliceDoc()
      session.current.text = () => session.current.initial
      view.destroy()
    }
  }, [file, session])
  useEffect(() => {
    const view = editor.current
    if (!view || line == null) return
    const position = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines))).from
    view.dispatch({
      selection: { anchor: position },
      effects: [EditorView.scrollIntoView(position, { y: 'center' }), setLinkedLine.of(position)]
    })
    const timeout = window.setTimeout(
      () => view.dispatch({ effects: setLinkedLine.of(null) }),
      1000
    )
    return () => window.clearTimeout(timeout)
  }, [file, line, lineRequest])
  return <div className="h-full min-w-0" ref={parent} />
}
