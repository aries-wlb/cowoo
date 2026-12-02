import { displayWorkspacePath } from '@cowoo/shared'
import { useSingleMountName } from '@/components/files/workspace-display-path'
import type { BrowserWorkspace } from '@/components/files/use-workspace-file-request'
import { mentionName, type Agent, type WorkspaceMention } from '@cowoo/shared'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar } from '@/components/sidebar/AgentAvatar'
import { MentionIcon } from './ReferenceLabel'

export type MentionOption = { kind: 'agent'; agent: Agent } | WorkspaceMention

export function MentionPickerPopover({
  workspace,
  options,
  activeIndex,
  onSelect,
  onHover
}: {
  workspace: BrowserWorkspace
  options: readonly MentionOption[]
  activeIndex: number
  onSelect(option: MentionOption): void
  onHover(index: number): void
}) {
  const mount = useSingleMountName(workspace)
  const { t } = useTranslation()
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])
  return (
    <div
      ref={list}
      role="listbox"
      aria-label={t('workspace.mentionHeader')}
      className="absolute bottom-full left-0 z-30 mb-1.5 max-h-52 w-full overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover p-1 text-[13px] text-popover-foreground"
    >
      {!options.length && (
        <div className="px-2 py-1 text-muted-foreground">{t('workspace.noMentionMatches')}</div>
      )}
      {options.map((option, index) => {
        const agent = option.kind === 'agent' ? option.agent : null
        const name = option.kind === 'agent' ? option.agent.name : mentionName(option)
        const detail =
          option.kind === 'agent'
            ? option.agent.scopeSummary
            : option.kind === 'skill'
              ? (option.description ?? '')
              : option.kind === 'browser'
                ? option.path
                : displayWorkspacePath(option.path, mount)
        const key =
          option.kind === 'agent'
            ? `agent:${option.agent.id}`
            : option.kind === 'browser'
              ? `browser:${option.tabId ?? option.path}`
              : `${option.kind}:${option.path}`
        return (
          <div
            key={key}
            className={
              index > 0 && options[index - 1]?.kind !== option.kind
                ? 'mt-1 border-t border-border pt-1'
                : undefined
            }
          >
            <button
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              title={detail}
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => onHover(index)}
              onClick={() => onSelect(option)}
              className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left aria-selected:bg-accent"
            >
              <span className="grid size-4 shrink-0 place-items-center text-muted-foreground">
                {agent ? (
                  <AgentAvatar agent={agent} className="size-4 text-[9px]" />
                ) : option.kind === 'browser' && option.faviconUrl ? (
                  <img src={option.faviconUrl} alt="" className="size-3.5 shrink-0 rounded-xs" />
                ) : (
                  option.kind !== 'agent' && <MentionIcon kind={option.kind} className="size-3.5" />
                )}
              </span>
              <span className="max-w-[62%] shrink-0 truncate font-semibold text-foreground">
                {name}
              </span>
              <span className="truncate text-xs text-muted-foreground">{detail}</span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
