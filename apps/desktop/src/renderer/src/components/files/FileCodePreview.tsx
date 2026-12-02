import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { Compartment, EditorState } from '@codemirror/state'
import { LanguageDescription } from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { oneDark } from '@codemirror/theme-one-dark'
import { githubLight, githubDark } from '@uiw/codemirror-theme-github'
import { EditorView, keymap, lineNumbers } from '@codemirror/view'
import { useEffect, useRef, type RefObject } from 'react'
import type { FilePreview } from '@cowoo/shared'

const editorTheme = EditorView.theme({
  '&': { height: '100%', fontSize: 'var(--code-size)' },
  '.cm-scroller': { overflow: 'auto', fontFamily: 'var(--code-font)', lineHeight: '1.6' },
  '.cm-lineNumbers .cm-gutterElement': { opacity: '0.78' },
  '.cm-content': { padding: '8px 0', cursor: 'text', userSelect: 'text' }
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
  session
}: {
  file: FilePreview
  line?: number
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
    if (!view || !line) return
    const position = view.state.doc.line(Math.max(1, Math.min(line, view.state.doc.lines))).from
    view.dispatch({
      selection: { anchor: position },
      effects: EditorView.scrollIntoView(position, { y: 'center' })
    })
  }, [file, line])
  return <div className="h-full min-w-0" ref={parent} />
}
