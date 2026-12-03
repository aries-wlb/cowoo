import {
  AVATAR_COLOR_KEYS,
  AVATAR_TEXT_LIMIT,
  limitAvatarText,
  type Agent,
  type AvatarAppearance
} from '@cowoo/shared'
import { Camera, Check } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AgentAvatar, AVATAR_TONES } from '@/components/sidebar/AgentAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'

async function makeThumbnail(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const edge = Math.min(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.drawImage(
      bitmap,
      (bitmap.width - edge) / 2,
      (bitmap.height - edge) / 2,
      edge,
      edge,
      0,
      0,
      128,
      128
    )
    return canvas.toDataURL('image/webp', 0.85)
  } finally {
    bitmap.close()
  }
}

export function AgentAvatarEditor({
  agent,
  avatar,
  onChange,
  onLoading
}: {
  agent: Pick<Agent, 'id' | 'scope' | 'name'>
  avatar: AvatarAppearance
  onChange: (avatar: AvatarAppearance) => void
  onLoading: (loading: boolean) => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [composition, setComposition] = useState<string | null>(null)
  async function upload(file?: File) {
    if (!file) return
    setError('')
    if (
      file.size > 8 * 1024 * 1024 ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
    ) {
      setError(t('agent.avatarFileError'))
      return
    }
    onLoading(true)
    try {
      onChange({ ...avatar, image: await makeThumbnail(file) })
    } catch {
      setError(t('agent.avatarFileError'))
    } finally {
      onLoading(false)
    }
  }
  return (
    <div className="flex flex-col items-center gap-2 py-2">
      <input
        type="file"
        ref={input}
        hidden
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void upload(file)
        }}
      />
      <Button
        type="button"
        variant="ghost"
        className="relative size-16 rounded-[28%] p-0"
        aria-label={t('agent.uploadAvatar')}
        title={t('agent.uploadAvatar')}
        onClick={() => input.current?.click()}
      >
        <AgentAvatar
          agent={{ ...agent, config: { avatar } }}
          size="lg"
          className="size-full text-2xl"
        />
        <span className="absolute bottom-0 right-0 grid size-5 place-items-center rounded-full border border-border bg-card text-foreground">
          <Camera className="size-3" />
        </span>
      </Button>
      {avatar.image ? (
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={() => onChange({ ...avatar, image: undefined })}
        >
          {t('agent.useTextAvatar')}
        </Button>
      ) : (
        <>
          <Input
            className="h-7 w-24 text-center"
            aria-label={t('agent.avatarText')}
            placeholder={t('agent.avatarText')}
            title={t('agent.avatarTextLimit', { count: AVATAR_TEXT_LIMIT })}
            value={composition ?? avatar.text}
            onCompositionStart={(event) => setComposition(event.currentTarget.value)}
            onCompositionEnd={(event) => {
              setComposition(null)
              onChange({ ...avatar, text: limitAvatarText(event.currentTarget.value) })
            }}
            onChange={(event) => {
              const { value } = event.currentTarget
              if (composition !== null) setComposition(value)
              else onChange({ ...avatar, text: limitAvatarText(value) })
            }}
          />
          <div className="flex max-w-full flex-wrap justify-center gap-1.5">
            {AVATAR_COLOR_KEYS.map((key, tone) => (
              <Button
                key={key}
                type="button"
                size="icon-xs"
                variant="link"
                className={cn('rounded-full bg-current hover:opacity-80', AVATAR_TONES[key])}
                aria-label={t(`avatarColors.${key}`)}
                title={t(`avatarColors.${key}`)}
                aria-pressed={avatar.tone === tone}
                onClick={() => onChange({ ...avatar, tone })}
              >
                {avatar.tone === tone && <Check className="size-3 text-white dark:text-black" />}
              </Button>
            ))}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
