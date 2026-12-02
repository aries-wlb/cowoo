import { containsAgentMention } from '@cowoo/shared'
import { describe, expect, it } from 'vitest'
import {
  detectActiveMentionQuery,
  findMentionedAgent,
  insertAgentMention
} from './composer-mention-parser'

const AGENTS = [
  { id: '1', name: 'Cowoo' },
  { id: '2', name: 'FE' },
  { id: '3', name: 'BE' }
] as unknown as Parameters<typeof findMentionedAgent>[1]

describe('composer-mention-parser', () => {
  it('detects @query at start or mid-sentence', () => {
    expect(detectActiveMentionQuery('@f', 2)).toEqual({ start: 0, end: 2, query: 'f' })
    expect(detectActiveMentionQuery('please @BE check api', 10)).toEqual({
      start: 7,
      end: 10,
      query: 'BE'
    })
    expect(detectActiveMentionQuery('foo@bar', 7)).toBeNull()
  })

  it('finds @Agent anywhere in message regardless of case', () => {
    expect(findMentionedAgent('can you @fe review this?', AGENTS)?.id).toBe('2')
    expect(findMentionedAgent('/learn @Cowoo check git', AGENTS)?.id).toBe('1')
    expect(findMentionedAgent('no mentions here', AGENTS)).toBeNull()
  })

  it('prefers the full multiword name over an agent sharing its first word', () => {
    const agents = [{ ...AGENTS[0]!, name: 'Skill' }, { ...AGENTS[1]!, name: 'Skill Expert' }]
    expect(detectActiveMentionQuery('@Skill Ex', 9, agents)?.query).toBe('Skill Ex')
    for (const roster of [agents, agents.toReversed()]) {
      expect(findMentionedAgent('ask @skill expert, please', roster)?.id).toBe(agents[1]!.id)
      expect(findMentionedAgent('@Skill please check', roster)?.id).toBe(agents[0]!.id)
      const picked = insertAgentMention('@sk', 'Skill', { start: 0, end: 3 }, roster)
      expect(picked.nextText).toBe('@Skill, ')
      expect(findMentionedAgent(`${picked.nextText}Expert mode`, roster)?.id).toBe(agents[0]!.id)
    }
    expect(detectActiveMentionQuery('@Skill Expert ', 14, agents)).toBeNull()
    expect(containsAgentMention('ask @C++ Hero for help', 'C++ Hero')).toBe(true)
    expect(containsAgentMention('email a@C++ Hero.com', 'C++ Hero')).toBe(false)
  })

  it('inserts @AgentName cleanly replacing active query', () => {
    expect(insertAgentMention('hello @f', 'FE', { start: 6, end: 8 })).toEqual({
      nextText: 'hello @FE ',
      nextCaret: 10
    })
    expect(insertAgentMention('hello @f world', 'FE', { start: 6, end: 8 })).toEqual({
      nextText: 'hello @FE world',
      nextCaret: 9
    })
  })
})
