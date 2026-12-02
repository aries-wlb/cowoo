import { describe, expect, it } from 'vitest'
import {
  AVATAR_COLOR_KEYS,
  CreateProjectAgentInputSchema,
  limitAvatarText,
  readAvatarAppearance,
  UpdateAgentInputSchema
} from './agent-schema.js'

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

  it.each([
    ['English', 'ABCD'],
    ['Chinese', '\u524d\u7aef\u5f00\u53d1'],
    ['mixed text', '\u524d\u7aefFE'],
    ['combined characters', 'a\u0301\u{1f469}\u200d\u{1f4bb}\u524d\u7aef']
  ])('accepts four visible characters and rejects a fifth in %s', (_language, text) => {
    const avatar = { text, tone: AVATAR_COLOR_KEYS.length - 1 }
    const projectAgent = { name: 'FE', engine: 'claude' }
    expect(UpdateAgentInputSchema.parse({ avatar }).avatar).toEqual(avatar)
    expect(CreateProjectAgentInputSchema.parse({ ...projectAgent, avatar }).avatar).toEqual(avatar)
    expect(
      UpdateAgentInputSchema.safeParse({ avatar: { ...avatar, text: `${text}X` } }).success
    ).toBe(false)
    expect(
      CreateProjectAgentInputSchema.safeParse({ ...projectAgent, avatar: `${text}X` }).success
    ).toBe(false)
    expect(limitAvatarText(`${text}X`)).toBe(text)
  })

  it('shortens legacy text without losing its color or image', () => {
    const avatar = {
      text: '\u524d\u7aef\u5f00\u53d1\u7ec4',
      tone: 3,
      image: 'data:image/webp;base64,UklGRg=='
    }
    expect(readAvatarAppearance(avatar)).toEqual({ ...avatar, text: '\u524d\u7aef\u5f00\u53d1' })
    expect(readAvatarAppearance('ABCDE')).toEqual({ text: 'ABCD' })
  })
})
