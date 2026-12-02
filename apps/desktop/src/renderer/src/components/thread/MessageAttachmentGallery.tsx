import type { MessageImageAttachment } from '@cowoo/shared'
import { memo, useEffect, useState } from 'react'
import { ImagePreviewer } from '@/components/files/ImagePreviewer'
import { useWorkspaceStore } from '@/state/workspace-store'

interface AttachmentThumbProps {
  readonly threadId: string
  readonly attachment: MessageImageAttachment
}

const AttachmentThumb = memo(function AttachmentThumb({
  threadId,
  attachment
}: AttachmentThumbProps) {
  const daemon = useWorkspaceStore((s) => s.daemon)
  const [url, setUrl] = useState<string | null>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  useEffect(() => {
    if (!daemon) return
    const abort = new AbortController()
    let objectUrl: string | null = null

    void fetch(
      `http://${daemon.host}:${daemon.port}/api/threads/${threadId}/attachments/${attachment.id}`,
      {
        headers: { Authorization: `Bearer ${daemon.token}` },
        signal: abort.signal
      }
    )
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!blob || abort.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => undefined)

    return () => {
      abort.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [daemon, threadId, attachment.id])

  if (!url) {
    return <div className="h-28 w-28 animate-pulse rounded-xl border border-border bg-muted/60" />
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPreviewOpen(true)}
        className="group relative overflow-hidden rounded-md border border-border bg-background/60 transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-ring"
      >
        <img
          src={url}
          alt={attachment.name}
          onLoad={(event) => {
            setSize({
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight
            })
          }}
          className="max-h-48 max-w-[16rem] object-cover"
        />
      </button>
      {previewOpen && size && (
        <ImagePreviewer
          url={url}
          name={attachment.name}
          width={size.width}
          height={size.height}
          close={() => setPreviewOpen(false)}
        />
      )}
    </>
  )
})

export const MessageAttachmentGallery = memo(function MessageAttachmentGallery({
  threadId,
  attachments
}: {
  readonly threadId: string
  readonly attachments: readonly MessageImageAttachment[]
}) {
  if (attachments.length === 0) return null
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {attachments.map((attachment) => (
        <AttachmentThumb key={attachment.id} threadId={threadId} attachment={attachment} />
      ))}
    </div>
  )
})
