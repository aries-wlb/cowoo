import { StateEffect, StateField, type Extension } from '@codemirror/state'
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view'
import type { FileGitBlameResponse, GitBlameCommit } from '@cowoo/shared'
import {
  createUncommittedCommit,
  formatRelativeBlameTime,
  remapBlameLines,
  UNCOMMITTED_BLAME_HASH
} from './git-blame-format'

export interface GitBlameLabels {
  readonly you: string
  readonly uncommitted: string
  readonly justNow: string
  readonly locale: string
}

export interface GitBlameHoverTarget {
  readonly commit: GitBlameCommit
  readonly lineNumber: number
  readonly anchorRect: DOMRect
}

interface GitBlameState {
  readonly data: FileGitBlameResponse | null
  readonly labels: GitBlameLabels
}

export const setGitBlameEffect = StateEffect.define<FileGitBlameResponse | null>()
export const setGitBlameLabelsEffect = StateEffect.define<GitBlameLabels>()

const blameTheme = EditorView.theme({
  '.cm-git-blame-inline': {
    display: 'inline-block',
    marginLeft: '2.5em',
    maxWidth: '56ch',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    verticalAlign: 'bottom',
    whiteSpace: 'nowrap',
    fontSize: '0.9em',
    fontFamily: 'var(--ui-font, sans-serif)',
    opacity: '0.46',
    color: 'var(--muted-foreground)',
    userSelect: 'none',
    cursor: 'default',
    transition: 'opacity 120ms ease'
  },
  '.cm-git-blame-inline-interactive:hover': {
    opacity: '0.88'
  }
})

class InlineBlameWidget extends WidgetType {
  constructor(
    private readonly text: string,
    private readonly commit: GitBlameCommit,
    private readonly lineNumber: number,
    private readonly onPointerMove: (
      target: GitBlameHoverTarget,
      point: { x: number; y: number }
    ) => void,
    private readonly onHoverLeave: () => void
  ) {
    super()
  }

  override eq(other: InlineBlameWidget): boolean {
    return (
      other.text === this.text &&
      other.lineNumber === this.lineNumber &&
      other.commit.hash === this.commit.hash &&
      other.commit.uncommitted === this.commit.uncommitted
    )
  }

  override toDOM(): HTMLElement {
    const span = document.createElement('span')
    span.className = this.commit.uncommitted
      ? 'cm-git-blame-inline'
      : 'cm-git-blame-inline cm-git-blame-inline-interactive'
    span.textContent = this.text
    span.setAttribute('aria-hidden', 'true')
    // Uncommitted lines only show inline ghost text without a hover card.
    if (!this.commit.uncommitted) {
      span.addEventListener('mousemove', (event) => {
        this.onPointerMove(
          {
            commit: this.commit,
            lineNumber: this.lineNumber,
            anchorRect: span.getBoundingClientRect()
          },
          { x: event.clientX, y: event.clientY }
        )
      })
      span.addEventListener('mouseleave', () => {
        this.onHoverLeave()
      })
    }
    return span
  }

  override ignoreEvent(): boolean {
    return true
  }
}

function resolveLineCommit(state: GitBlameState, lineNumber: number): GitBlameCommit | null {
  const { data, labels } = state
  if (!data || !data.isGitRepo) return null
  if (!data.tracked) return createUncommittedCommit(labels.you, labels.uncommitted)

  const hash = data.lines[lineNumber - 1]
  if (!hash || hash === UNCOMMITTED_BLAME_HASH || /^0+$/.test(hash)) {
    return createUncommittedCommit(labels.you, labels.uncommitted)
  }
  const commit = data.commits[hash]
  if (!commit || commit.uncommitted) {
    return createUncommittedCommit(labels.you, labels.uncommitted)
  }
  return commit
}

function formatInlineText(commit: GitBlameCommit, labels: GitBlameLabels): string {
  if (commit.uncommitted) return `${labels.you}, ${labels.uncommitted}`
  const relative = formatRelativeBlameTime(commit.authorTime, labels.locale, labels.justNow)
  const meta = relative ? `${commit.author}, ${relative}` : commit.author
  return commit.summary ? `${meta} • ${commit.summary}` : meta
}

export function createGitBlameExtension(
  initialLabels: GitBlameLabels,
  callbacks: {
    onPointerMove(target: GitBlameHoverTarget, point: { x: number; y: number }): void
    onHoverLeave(): void
  }
): Extension {
  const blameStateField = StateField.define<GitBlameState>({
    create: () => ({ data: null, labels: initialLabels }),
    update(value, tr) {
      let next = value
      for (const effect of tr.effects) {
        if (effect.is(setGitBlameEffect)) {
          next = { ...next, data: effect.value }
        } else if (effect.is(setGitBlameLabelsEffect)) {
          next = { ...next, labels: effect.value }
        }
      }
      if (tr.docChanged && next.data?.tracked && next.data.lines.length > 0) {
        const remapped = remapBlameLines(next.data.lines, tr.changes, tr.startState.doc, tr.newDoc)
        next = { ...next, data: { ...next.data, lines: remapped } }
      }
      return next
    }
  })

  const buildDecorations = (state: EditorView['state']): DecorationSet => {
    const blame = state.field(blameStateField)
    if (!blame.data?.isGitRepo) return Decoration.none
    const line = state.doc.lineAt(state.selection.main.head)
    const commit = resolveLineCommit(blame, line.number)
    if (!commit) return Decoration.none
    const widget = new InlineBlameWidget(
      formatInlineText(commit, blame.labels),
      commit,
      line.number,
      callbacks.onPointerMove,
      callbacks.onHoverLeave
    )
    return Decoration.set([Decoration.widget({ widget, side: 1 }).range(line.to)])
  }

  const decorationsField = StateField.define<DecorationSet>({
    create: (state) => buildDecorations(state),
    update(decorations, tr) {
      const blameChanged = tr.effects.some(
        (effect) => effect.is(setGitBlameEffect) || effect.is(setGitBlameLabelsEffect)
      )
      if (!blameChanged && !tr.docChanged && !tr.selection) return decorations
      return buildDecorations(tr.state)
    },
    provide: (field) => EditorView.decorations.from(field)
  })

  return [blameStateField, decorationsField, blameTheme]
}
