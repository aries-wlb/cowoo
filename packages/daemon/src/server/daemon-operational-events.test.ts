import { diagnosticErrorCode } from '@cowoo/shared'
import { expect, it } from 'vitest'
import { describeOperationalEvent } from './daemon-operational-events.js'

it('keeps interaction identifiers and excludes sensitive details from diagnostics', () => {
  const diagnostic = describeOperationalEvent({
    kind: 'interaction_requested',
    interaction: {
      kind: 'approval',
      requestId: 'request-id',
      threadId: 'thread-id',
      messageId: 'message-id',
      agentId: 'agent-id',
      createdAt: 0,
      title: 'private title',
      action: 'private command',
      detail: { token: 'private token' },
      options: [{ id: 'allow', label: 'Allow', kind: 'allow_once' }]
    }
  })

  expect(diagnostic).toEqual({
    event: 'interaction_requested',
    threadId: 'thread-id',
    requestId: 'request-id',
    kind: 'approval'
  })
  expect(diagnosticErrorCode(Object.assign(new Error('private error'), { code: 'EACCES' }))).toBe(
    'EACCES'
  )
  expect(
    diagnosticErrorCode(Object.assign(new Error('private error'), { code: 'PRIVATE_VALUE' }))
  ).toBeUndefined()
})
