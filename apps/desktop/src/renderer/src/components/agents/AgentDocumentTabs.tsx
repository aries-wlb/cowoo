import { FileText } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

const areaClass =
  'block w-full resize-y bg-card p-3 font-mono text-xs leading-relaxed focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'

interface DocumentTabsProps {
  documentTab: string
  setDocumentTab(value: string): void
  identity: string
  setIdentity(value: string): void
  memory: string
  setMemory(value: string): void
  topics?: string[]
}

export function AgentDocumentTabs({
  documentTab,
  setDocumentTab,
  identity,
  setIdentity,
  memory,
  setMemory,
  topics
}: DocumentTabsProps) {
  const { t } = useTranslation()
  return (
    <Tabs.Root
      value={documentTab}
      onValueChange={setDocumentTab}
      className="overflow-hidden rounded-lg border border-border bg-card"
    >
      <Tabs.List
        aria-label={t('agent.profileDocuments')}
        className="flex items-end overflow-x-auto border-b border-border bg-muted/50"
      >
        {(['identity', 'memory'] as const).map((key) => (
          <Tabs.Trigger key={key} value={key} asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 shrink-0 gap-1.5 rounded-none border-r border-border px-3 font-mono font-normal text-muted-foreground focus-visible:-outline-offset-2 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-[inset_0_2px_0_var(--brand)]"
            >
              <FileText aria-hidden="true" className="size-3.5 opacity-70" />
              {key === 'identity' ? 'identity.md' : 'MEMORY.md'}
            </Button>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      <Tabs.Content value="identity">
        <textarea
          aria-label="identity.md"
          rows={12}
          className={areaClass}
          value={identity}
          onChange={(e) => setIdentity(e.target.value)}
        />
      </Tabs.Content>
      <Tabs.Content value="memory">
        <textarea
          aria-label="memory/MEMORY.md"
          rows={12}
          className={areaClass}
          value={memory}
          onChange={(e) => setMemory(e.target.value)}
        />
        {topics && topics.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-border bg-muted/30 px-3 py-1.5">
            {topics.map((topic) => (
              <span
                key={topic}
                className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
              >
                {topic}.md
              </span>
            ))}
          </div>
        )}
      </Tabs.Content>
    </Tabs.Root>
  )
}
