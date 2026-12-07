import type { RepoGitStatus } from '@cowoo/shared'
import { describe, expect, it } from 'vitest'
import { groupChangesByAgent } from './git-agent-groups'

describe('groupChangesByAgent', () => {
  it('groups files by agent, marks shared files, and orders agents before human/unattributed', () => {
    const repo: RepoGitStatus = {
      repoId: 'cowoo-2',
      repoName: 'cowoo-2',
      repoPath: '/tmp/cowoo-2',
      workspacePrefix: 'cowoo-2',
      branch: 'main',
      ahead: 0,
      behind: 0,
      staged: [],
      unstaged: [
        {
          path: 'src/shared.ts',
          status: 'modified',
          section: 'unstaged',
          additions: 12,
          deletions: 3,
          attributions: [
            {
              authorKind: 'agent',
              agentId: 'ag-be',
              agentName: 'Backend',
              threadId: 'th-1',
              threadTitle: 'Refactor Git',
              isDirectThread: false,
              messageId: 'm-1',
              linesChanged: 8,
              updatedAt: 200
            },
            {
              authorKind: 'agent',
              agentId: 'ag-fe',
              agentName: 'Frontend',
              threadId: 'th-dm',
              threadTitle: 'Frontend',
              isDirectThread: true,
              messageId: 'm-2',
              linesChanged: 4,
              updatedAt: 100
            }
          ]
        },
        {
          path: 'src/styles.css',
          status: 'modified',
          section: 'unstaged',
          additions: 2,
          deletions: 0,
          attributions: [
            {
              authorKind: 'human',
              agentId: null,
              agentName: null,
              threadId: 'th-1',
              threadTitle: 'Refactor Git',
              isDirectThread: false,
              messageId: null,
              linesChanged: 2,
              updatedAt: 300
            }
          ]
        },
        {
          path: 'README.md',
          status: 'modified',
          section: 'unstaged',
          additions: 1,
          deletions: 0
        }
      ]
    }

    const groups = groupChangesByAgent([repo])
    expect(groups.map((g) => g.key)).toEqual([
      'agent:ag-be',
      'agent:ag-fe',
      'human',
      'unattributed'
    ])
    expect(groups[0]?.entries[0]?.sharedFile).toBe(true)
    expect(groups[1]?.entries[0]?.sharedFile).toBe(true)
    expect(groups[2]?.entries[0]?.sharedFile).toBe(false)
    expect(groups[3]?.entries[0]?.file.path).toBe('README.md')
  })
})
