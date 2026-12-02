import type { TFunction } from 'i18next'
import type { MessageStep } from '@cowoo/shared'

type ToolStep = Extract<MessageStep, { kind: 'tool' }>

function shortenPath(raw: string): string {
  const cleaned = raw.replace(/^\/Users\/[^/]+\/\.cowoo\/projects\/[^/]+\/workspace\//, '')
  const parts = cleaned.split('/').filter(Boolean)
  if (parts.length <= 3) {
    return cleaned
  }
  return parts.slice(-3).join('/')
}

function readStringField(input: unknown, keys: readonly string[]): string | null {
  if (!input || typeof input !== 'object') {
    return null
  }
  const obj = input as Record<string, unknown>
  for (const key of keys) {
    const val = obj[key]
    if (typeof val === 'string' && val.trim()) {
      return val.trim()
    }
  }
  return null
}

/** Formats a single tool call into a concise Codex / Claude Code style 1-line label. */
export function formatToolStepLabel(step: ToolStep, t: TFunction): string {
  const name = step.name
  const lower = name.toLowerCase()

  const isIdentity = lower === 'update_identity' || lower === 'mcp__cowoo__update_identity'
  if (isIdentity || lower === 'write_memory' || lower === 'mcp__cowoo__write_memory') {
    if (step.status === 'error') return t('trace.memoryFailed')
    if (step.status === 'running') return t('trace.memoryUpdating')
    if (isIdentity) return t('trace.identityUpdated')
    const topic = readStringField(step.input, ['topic'])
    return topic ? t('trace.memoryUpdatedTopic', { topic }) : t('trace.memoryUpdated')
  }
  if (name === 'mcp__cowoo__read_memory' || lower === 'read_memory') {
    const topic = readStringField(step.input, ['topic'])
    return topic ? `Read memory (${topic})` : 'Read memory'
  }
  if (name === 'mcp__cowoo__handoff_to_agent' || lower === 'handoff_to_agent') {
    const target = readStringField(step.input, ['target_agent'])
    return target ? `Handed off to @${target}` : 'Handed off task'
  }

  if (lower === 'read' || lower === 'view_file' || lower === 'read_file') {
    const file = readStringField(step.input, ['file_path', 'path', 'filePath'])
    return file ? `Read ${shortenPath(file)}` : 'Read file'
  }
  if (lower === 'edit' || lower === 'write' || lower === 'multiedit' || lower === 'write_file') {
    const file = readStringField(step.input, ['file_path', 'path', 'filePath'])
    return file ? `Edited ${shortenPath(file)}` : 'Edited file'
  }
  if (lower === 'glob' || lower === 'list_dir' || lower === 'ls') {
    const target = readStringField(step.input, ['pattern', 'path'])
    return target ? `Listed ${shortenPath(target)}` : 'Listed files'
  }
  if (lower === 'grep' || lower === 'rg' || lower === 'search') {
    const pattern = readStringField(step.input, ['pattern', 'query'])
    return pattern ? `Searched "${pattern.slice(0, 36)}"` : 'Searched codebase'
  }
  if (lower === 'bash' || lower === 'shell' || lower === 'run_command') {
    const cmd = readStringField(step.input, ['command', 'cmd'])
    return cmd ? `Ran ${cmd.replace(/\s+/g, ' ').slice(0, 48)}` : 'Ran command'
  }
  return name.replace(/^mcp__[^_]+__/, '')
}

export function formatDuration(durationMs: number): string {
  const secs = Math.max(0, Math.floor(durationMs / 1000))
  if (secs < 60) {
    return `${secs}s`
  }
  const mins = Math.floor(secs / 60)
  const rem = secs % 60
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`
}

/** Builds a concise 1-line summary for a completed or active turn trace. */
export function buildTraceSummary(
  steps: readonly MessageStep[],
  streaming: boolean,
  t: TFunction
): string {
  const toolSteps = steps.filter((s): s is ToolStep => s.kind === 'tool')
  if (streaming) {
    const running = toolSteps.toReversed().find((s) => s.status === 'running')
    if (running) {
      return `${formatToolStepLabel(running, t)}…`
    }
    return t('workspace.thinking')
  }

  let reads = 0
  let searches = 0
  let edits = 0
  let commands = 0
  let memoryUpdates = 0
  let memoryFailed = false
  let other = 0

  for (const step of toolSteps) {
    const lower = step.name.toLowerCase()
    if (lower.includes('update_identity') || lower.includes('write_memory')) {
      if (step.status === 'ok') memoryUpdates += 1
      if (step.status === 'error') memoryFailed = true
    } else if (lower === 'read' || lower === 'view_file' || lower === 'read_file') {
      reads += 1
    } else if (lower === 'glob' || lower === 'grep' || lower === 'ls' || lower === 'list_dir') {
      searches += 1
    } else if (lower === 'edit' || lower === 'write' || lower === 'multiedit') {
      edits += 1
    } else if (lower === 'bash' || lower === 'shell' || lower === 'run_command') {
      commands += 1
    } else {
      other += 1
    }
  }

  const parts: string[] = []
  const explored = reads + searches
  if (explored > 0) parts.push(`Explored ${explored} ${explored === 1 ? 'item' : 'items'}`)
  if (edits > 0) parts.push(`Edited ${edits} ${edits === 1 ? 'file' : 'files'}`)
  if (commands > 0) parts.push(t('trace.commands', { count: commands }))
  if (memoryUpdates > 0) parts.push(t('trace.memoryUpdated'))
  if (memoryFailed) parts.push(t('trace.memoryFailed'))
  if (other > 0 && parts.length === 0) parts.push(`${other} ${other === 1 ? 'action' : 'actions'}`)
  return parts.join(' · ')
}
