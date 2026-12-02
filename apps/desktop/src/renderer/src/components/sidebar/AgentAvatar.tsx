import { readAvatarAppearance, type Agent } from '@cowoo/shared'
import { Sparkles } from 'lucide-react'
import { memo } from 'react'
import { cn } from '@/lib/class-names'

export const AVATAR_TONES = [
  'bg-[oklch(0.488_0.243_264.376)] text-white',
  'bg-[oklch(0.55_0.16_160)] text-white',
  'bg-[oklch(0.58_0.17_38)] text-white',
  'bg-[oklch(0.54_0.18_305)] text-white',
  'bg-[oklch(0.54_0.15_215)] text-white'
] as const

const SIZE_CLASSES = {
  sm: 'size-7 text-[11px]',
  md: 'size-8 text-xs',
  lg: 'size-9 text-[13px]'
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

export const AgentAvatar = memo(function AgentAvatar({
  agent,
  size = 'md',
  className
}: AgentAvatarProps) {
  const isBuiltin = agent.scope === 'builtin'
  const avatar = readAvatarAppearance(agent.config?.avatar)
  const defaultTone = isBuiltin ? 0 : (hashString(agent.name) % (AVATAR_TONES.length - 1)) + 1
  const toneClass = AVATAR_TONES[avatar.tone ?? defaultTone]

  return (
    <span
      data-slot="agent-avatar"
      className={cn(
        'inline-flex shrink-0 select-none overflow-hidden items-center justify-center rounded-full font-semibold tracking-tight',
        SIZE_CLASSES[size],
        toneClass,
        className
      )}
    >
      {avatar.image ? (
        <img src={avatar.image} alt="" className="size-full object-cover" />
      ) : avatar.text ? (
        avatar.text
      ) : isBuiltin ? (
        <Sparkles className={size === 'sm' ? 'size-3.5' : 'size-4'} />
      ) : (
        getInitials(agent.name)
      )}
    </span>
  )
})
