import { X } from 'lucide-react'
import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ImagePreviewer } from '@/components/files/ImagePreviewer'
import type { PendingComposerImage } from './use-composer-images'

interface ComposerImageStripProps {
  readonly images: readonly PendingComposerImage[]
  onRemove(localId: string): void
}

interface PreviewTarget {
  readonly url: string
  readonly name: string
  readonly width: number
  readonly height: number
}

export function ComposerStatusBanners({
  escapeAbortArmed,
  error
}: {
  readonly escapeAbortArmed: boolean
  readonly error: string | null
}) {
  const { t } = useTranslation()
  return (
    <>
      {escapeAbortArmed && (
        <div role="status" aria-live="polite" className="mb-2 flex justify-center">
          <span className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground shadow-sm">
            {t('workspace.pressEscAgainToStop', 'Press Esc again to stop')}
          </span>
        </div>
      )}
      {error && (
        <div className="mb-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}
    </>
  )
}

export const ComposerImageStrip = memo(function ComposerImageStrip({
  images,
  onRemove
}: ComposerImageStripProps) {
  const { t } = useTranslation()
  const [preview, setPreview] = useState<PreviewTarget | null>(null)
  const [dimensions, setDimensions] = useState<Record<string, { width: number; height: number }>>(
    {}
  )

  if (images.length === 0) return null

  return (
    <>
      <div className="mb-2.5 flex flex-wrap items-center gap-2.5 px-1">
        {images.map((image) => (
          <div key={image.localId} className="group relative size-14">
            <button
              type="button"
              onClick={() => {
                const dim = dimensions[image.localId]
                setPreview({
                  url: image.previewUrl,
                  name: image.name,
                  width: dim?.width || 800,
                  height: dim?.height || 600
                })
              }}
              className="block size-full overflow-hidden rounded-xl border border-border bg-muted transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <img
                src={image.previewUrl}
                alt={image.name}
                onLoad={(event) => {
                  const { naturalWidth: width, naturalHeight: height } = event.currentTarget
                  setDimensions((prev) => ({ ...prev, [image.localId]: { width, height } }))
                }}
                className="size-full object-cover"
              />
            </button>
            <button
              type="button"
              aria-label={t('workspace.removeImage', {
                name: image.name,
                defaultValue: 'Remove {{name}}'
              })}
              onClick={(event) => {
                event.stopPropagation()
                onRemove(image.localId)
              }}
              className="absolute -right-1.5 -top-1.5 inline-flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition hover:bg-accent hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
      </div>

      {preview && (
        <ImagePreviewer
          url={preview.url}
          name={preview.name}
          width={preview.width}
          height={preview.height}
          close={() => setPreview(null)}
        />
      )}
    </>
  )
})
