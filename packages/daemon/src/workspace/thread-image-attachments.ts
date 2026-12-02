import { randomUUID } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  MessageImageMimeTypeSchema,
  type MessageImageAttachment,
  type MessageImageMimeType
} from '@cowoo/shared'
import { threadAttachmentsDir, type CowooPaths } from '../paths/cowoo-paths.js'

export const MAX_IMAGE_ATTACHMENT_BYTES = 8 * 1024 * 1024

const MIME_TO_EXT: Record<MessageImageMimeType, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif'
}

const EXT_TO_MIME: Record<string, MessageImageMimeType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif'
}

const SAFE_ATTACHMENT_ID = /^[a-f0-9-]+\.(png|jpg|webp|gif)$/i

export interface ResolvedImageAttachment {
  readonly id: string
  readonly name: string
  readonly mimeType: MessageImageMimeType
  readonly path: string
  readonly size: number
}

export function normalizeImageMimeType(raw: string): MessageImageMimeType | null {
  const base = raw.split(';')[0]?.trim().toLowerCase() ?? ''
  const normalized = base === 'image/jpg' ? 'image/jpeg' : base
  const parsed = MessageImageMimeTypeSchema.safeParse(normalized)
  return parsed.success ? parsed.data : null
}

export async function saveThreadImageAttachment(
  paths: CowooPaths,
  threadId: string,
  input: {
    readonly name?: string
    readonly mimeType: string
    readonly bytes: Uint8Array
  }
): Promise<MessageImageAttachment> {
  const mimeType = normalizeImageMimeType(input.mimeType)
  if (!mimeType) {
    throw new Error('Unsupported image type. Use PNG, JPEG, WebP, or GIF.')
  }
  if (input.bytes.byteLength === 0) {
    throw new Error('Image file is empty.')
  }
  if (input.bytes.byteLength > MAX_IMAGE_ATTACHMENT_BYTES) {
    throw new Error('Image exceeds the 8 MB limit.')
  }

  const ext = MIME_TO_EXT[mimeType]
  const id = `${randomUUID()}.${ext}`
  const dir = threadAttachmentsDir(paths, threadId)
  await mkdir(dir, { recursive: true })
  const filePath = join(dir, id)
  await writeFile(filePath, input.bytes, { mode: 0o600 })

  const cleanName = basename(input.name?.trim() || `image.${ext}`).slice(0, 120) || `image.${ext}`
  return {
    id,
    name: cleanName,
    mimeType,
    size: input.bytes.byteLength
  }
}

export function resolveThreadImageAttachmentPath(
  paths: CowooPaths,
  threadId: string,
  attachmentId: string
): { readonly path: string; readonly mimeType: MessageImageMimeType } {
  if (!SAFE_ATTACHMENT_ID.test(attachmentId)) {
    throw new Error('Invalid image attachment id')
  }
  const ext = attachmentId.slice(attachmentId.lastIndexOf('.') + 1).toLowerCase()
  const mimeType = EXT_TO_MIME[ext]
  if (!mimeType) {
    throw new Error('Unsupported image attachment extension')
  }
  return {
    path: join(threadAttachmentsDir(paths, threadId), attachmentId),
    mimeType
  }
}

export async function readThreadImageAttachment(
  paths: CowooPaths,
  threadId: string,
  attachmentId: string
): Promise<{ readonly bytes: Buffer; readonly mimeType: MessageImageMimeType }> {
  const { path, mimeType } = resolveThreadImageAttachmentPath(paths, threadId, attachmentId)
  const info = await stat(path)
  if (!info.isFile() || info.size > MAX_IMAGE_ATTACHMENT_BYTES) {
    throw new Error('Image attachment unavailable')
  }
  return { bytes: await readFile(path), mimeType }
}

export function resolveTurnImageAttachments(
  paths: CowooPaths,
  threadId: string,
  attachments: readonly MessageImageAttachment[]
): ResolvedImageAttachment[] {
  return attachments.map((attachment) => {
    const resolved = resolveThreadImageAttachmentPath(paths, threadId, attachment.id)
    return {
      id: attachment.id,
      name: attachment.name,
      mimeType: resolved.mimeType,
      path: resolved.path,
      size: attachment.size
    }
  })
}
