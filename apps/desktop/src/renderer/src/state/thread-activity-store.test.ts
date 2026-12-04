import type { Message, Thread } from '@cowoo/shared'
import { beforeEach, expect, it } from 'vitest'
import {
  recordThreadMessageActivity,
  seedThreadActivity,
  useThreadActivityStore
} from './thread-activity-store'

const reply: Message = {
  id: 'reply',
  threadId: 'task',
  senderType: 'agent',
  senderAgentId: 'reviewer',
  targetAgentId: null,
  content: 'Reply',
  steps: [],
  status: 'done',
  usage: null,
  createdAt: 2,
  completedAt: 3
}

beforeEach(() => useThreadActivityStore.setState({}, true))

it('merges a late thread listing with newer message activity and ignores duplicate updates', () => {
  recordThreadMessageActivity(reply)
  seedThreadActivity([
    {
      id: 'task',
      projectId: 'project',
      title: 'Task',
      pinned: false,
      workspaceMode: 'local',
      worktrees: [],
      status: 'idle',
      createdAt: 0,
      updatedAt: 1,
      activity: {
        latestTextMessage: { id: 'request', createdAt: 1, text: 'Request' },
        participantAgentIds: ['builder', 'reviewer']
      }
    } satisfies Thread
  ])
  const activity = useThreadActivityStore.getState().task
  expect(activity).toEqual({
    latestTextMessage: { id: 'reply', createdAt: 2, text: 'Reply' },
    participantAgentIds: ['reviewer', 'builder']
  })
  recordThreadMessageActivity(reply)
  expect(useThreadActivityStore.getState().task).toBe(activity)
})

it('adds agents when their turns start and keeps preview text through empty or failed turns', () => {
  recordThreadMessageActivity(reply)
  recordThreadMessageActivity({
    ...reply,
    id: 'next',
    senderAgentId: 'tester',
    createdAt: 4,
    content: '',
    status: 'streaming'
  })
  recordThreadMessageActivity({
    ...reply,
    id: 'next',
    senderAgentId: 'tester',
    createdAt: 4,
    content: 'Tool failed',
    status: 'error'
  })
  expect(useThreadActivityStore.getState().task).toEqual({
    latestTextMessage: { id: 'reply', createdAt: 2, text: 'Reply' },
    participantAgentIds: ['reviewer', 'tester']
  })
})
