import { describe, expect, it } from 'vitest'
import { readAvatarAppearance, UpdateAgentInputSchema } from './agent-schema.js'

describe('agent avatars', () => {
  it('reads legacy text and preserves a selected palette and image', () => {
    expect(readAvatarAppearance('FE')).toEqual({ text: 'FE' })
    const avatar = { text: 'FE', tone: 2, image: 'data:image/webp;base64,UklGRg==' }
    expect(readAvatarAppearance(UpdateAgentInputSchema.parse({ avatar }).avatar)).toEqual(avatar)
  })

  it('rejects remote images and oversized thumbnails', () => {
    for (const image of [
      'https://example.org/avatar.webp',
      `data:image/webp;base64,${'A'.repeat(65536)}`
    ]) {
      expect(UpdateAgentInputSchema.safeParse({ avatar: { text: '', image } }).success).toBe(false)
    }
  })
})
