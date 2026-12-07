import type { GitChangeSection, GitStatusFile } from '@cowoo/shared'
import { ChevronRight, Minus, Plus, Undo2 } from 'lucide-react'
import { Fragment, memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/class-names'
import {
  collectFolderFiles,
  gitStatusDotClass,
  type GitChangeFolderNode,
  type GitChangeTreeNode
} from './git-change-tree'
import { GitChangeFileRow, type GitChangeRowHandlers } from './GitChangeFileRow'

interface TreeNodesProps extends GitChangeRowHandlers {
  readonly section: GitChangeSection
  readonly nodes: readonly GitChangeTreeNode[]
  readonly depth: number
}

export const GitChangeTreeNodes = memo(function GitChangeTreeNodes({
  section,
  nodes,
  depth,
  ...handlers
}: TreeNodesProps) {
  return (
    <ul className="space-y-px">
      {nodes.map((node) =>
        node.kind === 'folder' ? (
          <FolderRow key={node.id} section={section} node={node} depth={depth} {...handlers} />
        ) : (
          <GitChangeFileRow
            key={node.id}
            file={node.file}
            name={node.name}
            depth={depth}
            showParent={false}
            {...handlers}
          />
        )
      )}
    </ul>
  )
})

export const GitChangeFlatList = memo(function GitChangeFlatList({
  files,
  ...handlers
}: GitChangeRowHandlers & { readonly files: readonly GitStatusFile[] }) {
  return (
    <ul className="space-y-px">
      {files.map((file) => (
        <GitChangeFileRow
          key={`${file.section}:${file.path}`}
          file={file}
          name={file.path.split('/').pop() ?? file.path}
          depth={0}
          showParent
          {...handlers}
        />
      ))}
    </ul>
  )
})

const FolderRow = memo(function FolderRow({
  section,
  node,
  depth,
  ...handlers
}: GitChangeRowHandlers & {
  readonly section: GitChangeSection
  readonly node: GitChangeFolderNode
  readonly depth: number
}) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState(true)

  const folderPaths = () => collectFolderFiles(node).map((file) => file.path)

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        title={node.path}
        style={{ paddingLeft: `${depth * 11 + 6}px` }}
        onClick={() => setExpanded((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setExpanded((prev) => !prev)
          }
        }}
        className="group flex h-[22px] w-full items-center justify-between gap-1 rounded-sm pr-1 text-left text-[12px] text-foreground outline-none hover:bg-accent focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 items-center gap-1">
          <ChevronRight
            className={cn(
              'size-3 shrink-0 text-muted-foreground transition-transform',
              expanded && 'rotate-90'
            )}
          />
          <span className="truncate">
            {node.segments.map((seg, idx) => (
              <Fragment key={`${seg}-${idx}`}>
                {idx > 0 && <span className="mx-0.5 text-muted-foreground/50">/</span>}
                <span>{seg}</span>
              </Fragment>
            ))}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-0.5">
          <span className="hidden items-center gap-0.5 group-hover:inline-flex group-focus-within:inline-flex">
            {section === 'unstaged' && handlers.onDiscardPaths && (
              <button
                type="button"
                disabled={handlers.busy}
                title={t('diff.discardFolder', 'Discard folder changes')}
                aria-label={t('diff.discardFolder', 'Discard folder changes')}
                onClick={(e) => {
                  e.stopPropagation()
                  const paths = folderPaths()
                  if (paths.length > 0) handlers.onDiscardPaths?.(node.path, paths)
                }}
                className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-destructive"
              >
                <Undo2 className="size-3" />
              </button>
            )}
            <button
              type="button"
              disabled={handlers.busy}
              title={
                section === 'staged'
                  ? t('diff.unstageFolder', 'Unstage folder changes')
                  : t('diff.stageFolder', 'Stage folder changes')
              }
              aria-label={
                section === 'staged'
                  ? t('diff.unstageFolder', 'Unstage folder changes')
                  : t('diff.stageFolder', 'Stage folder changes')
              }
              onClick={(e) => {
                e.stopPropagation()
                const paths = folderPaths()
                if (paths.length === 0) return
                if (section === 'staged') handlers.onUnstagePaths?.(paths)
                else handlers.onStagePaths?.(paths)
              }}
              className="inline-flex size-4 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
            >
              {section === 'staged' ? <Minus className="size-3" /> : <Plus className="size-3" />}
            </button>
          </span>
          <span className="inline-flex w-3.5 items-center justify-center">
            <span className={cn('size-1.5 rounded-full', gitStatusDotClass(node.status))} />
          </span>
        </span>
      </div>
      {expanded && (
        <GitChangeTreeNodes
          section={section}
          nodes={node.children}
          depth={depth + 1}
          {...handlers}
        />
      )}
    </li>
  )
})
