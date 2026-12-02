import { readAvatarAppearance, type Agent } from '@cowoo/shared'
import { Sparkles } from 'lucide-react'
import { memo } from 'react'
import { cn } from '@/lib/class-names'

export const AVATAR_TONES = [
  'text-[oklch(0.488_0.243_264.376)] dark:text-[oklch(0.75_0.14_264.376)]',
  'text-[oklch(0.55_0.16_160)] dark:text-[oklch(0.76_0.14_160)]',
  'text-[oklch(0.58_0.17_38)] dark:text-[oklch(0.77_0.14_38)]',
  'text-[oklch(0.54_0.18_305)] dark:text-[oklch(0.76_0.14_305)]',
  'text-[oklch(0.54_0.15_215)] dark:text-[oklch(0.76_0.12_215)]'
] as const

const SIZE_CLASSES = {
  sm: 'size-8 text-sm',
  md: 'size-9 text-base',
  lg: 'size-10 text-lg'
} as const

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

function getInitials(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9]/g, '')
  if (cleaned.length <= 2) {
    return cleaned.toUpperCase() || '?'
  }
  return cleaned.slice(0, 2).toUpperCase()
}

interface AgentAvatarProps {
  readonly agent: Pick<Agent, 'id' | 'name' | 'scope'> & Partial<Pick<Agent, 'config'>>
  readonly size?: 'sm' | 'md' | 'lg'
  readonly className?: string
}

export function agentToneClass(agent: AgentAvatarProps['agent']) {
  const defaultTone =
    agent.scope === 'builtin' ? 0 : (hashString(agent.name) % (AVATAR_TONES.length - 1)) + 1
  return AVATAR_TONES[readAvatarAppearance(agent.config?.avatar).tone ?? defaultTone]
}

export const agentChipClass =
  'rounded-md border border-current/20 bg-current/10 px-1 text-[0.9em] font-medium'

export const AgentAvatar = memo(function AgentAvatar({
  agent,
  size = 'md',
  className
}: AgentAvatarProps) {
  const isBuiltin = agent.scope === 'builtin'
  const avatar = readAvatarAppearance(agent.config?.avatar)
  return (
    <span
      data-slot="agent-avatar"
      className={cn(
        'inline-flex shrink-0 select-none overflow-hidden items-center justify-center rounded-full bg-current/10 font-semibold tracking-tight',
        SIZE_CLASSES[size],
        agentToneClass(agent),
        className
      )}
    >
      {avatar.image ? (
        <img src={avatar.image} alt="" className="size-full object-cover" />
      ) : avatar.text ? (
        avatar.text
      ) : isBuiltin ? (
        <Sparkles className="size-1/2" />
      ) : (
        getInitials(agent.name)
      )}
    </span>
  )
})
