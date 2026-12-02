import {
  agentMentionPattern,
  workspaceMentions,
  type Agent,
  type WorkspaceMention
} from '@cowoo/shared'
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import { RangeSetBuilder } from '@codemirror/state'
import { createRoot, type Root } from 'react-dom/client'
import { agentChipClass, agentToneClass } from '@/components/sidebar/AgentAvatar'
import type { BrowserWorkspace } from '@/components/files/use-workspace-file-request'
import { ReferenceLabel } from './ReferenceLabel'

const widgetRoots = new WeakMap<HTMLElement, Root>()

class ReferenceWidget extends WidgetType {
  constructor(
    readonly mention: WorkspaceMention,
    readonly workspace: BrowserWorkspace
  ) {
    super()
  }
  eq(other: ReferenceWidget) {
    return (
      other.mention.kind === this.mention.kind &&
      other.mention.path === this.mention.path &&
      other.workspace.projectId === this.workspace.projectId &&
      other.workspace.threadId === this.workspace.threadId
    )
  }
  toDOM() {
    const element = document.createElement('span')
    const root = createRoot(element)
    widgetRoots.set(element, root)
    root.render(<ReferenceLabel mention={this.mention} workspace={this.workspace} />)
    return element
  }
  destroy(element: HTMLElement) {
    const root = widgetRoots.get(element)
    widgetRoots.delete(element)
    queueMicrotask(() => root?.unmount())
  }
}

export function composerDecorations(agents: readonly Agent[], workspace: BrowserWorkspace) {
  const pattern = agentMentionPattern(agents.map((a) => a.name))
  const tones = new Map(agents.map((a) => [a.name.toLowerCase(), agentToneClass(a)]))
  function build(view: EditorView) {
    const text = view.state.doc.toString()
    const refs = new RangeSetBuilder<Decoration>()
    const marks = new RangeSetBuilder<Decoration>()
    for (const { from, to, mention } of workspaceMentions(text))
      refs.add(from, to, Decoration.replace({ widget: new ReferenceWidget(mention, workspace) }))
    if (pattern)
      for (const m of text.matchAll(pattern))
        marks.add(
          m.index,
          m.index + m[0].length,
          Decoration.mark({ class: `${agentChipClass} ${tones.get(m[1]!.toLowerCase())}` })
        )
    return { refs: refs.finish(), marks: marks.finish() }
  }
  const plugin = ViewPlugin.define((view) => ({
    sets: build(view),
    update(update: import('@codemirror/view').ViewUpdate) {
      if (update.docChanged) this.sets = build(update.view)
    }
  }))
  return [
    plugin,
    EditorView.decorations.of((view) => view.plugin(plugin)!.sets.refs),
    EditorView.atomicRanges.of((view) => view.plugin(plugin)!.sets.refs),
    EditorView.decorations.of((view) => view.plugin(plugin)!.sets.marks)
  ]
}
