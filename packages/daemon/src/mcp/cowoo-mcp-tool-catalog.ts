import { COWOO_MCP_TOOL_NAMES } from './cowoo-mcp-contract.js'

export interface CowooMcpToolDefinition {
  readonly name: string
  readonly description: string
  readonly inputSchema: Record<string, unknown>
}

export const BASE_COWOO_MCP_TOOLS: readonly CowooMcpToolDefinition[] = [
  {
    name: COWOO_MCP_TOOL_NAMES.setThreadTitle,
    description: 'Name this task thread with a brief summary of its opening request in the user’s language.',
    inputSchema: { type: 'object', properties: { title: { type: 'string', minLength: 1, maxLength: 120 } }, required: ['title'] }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.updateIdentity,
    description:
      'Update your own role identity Markdown and concise one-line scope summary (synced to the Project Roster visible to teammates).',
    inputSchema: {
      type: 'object',
      properties: {
        scope_summary: {
          type: 'string',
          description: 'Concise 1-line summary (<= 160 chars) of what you own in this project.'
        },
        identity_md: {
          type: 'string',
          description: 'Full Markdown describing your responsibilities, boundaries, and conventions.'
        }
      },
      required: ['scope_summary', 'identity_md']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.writeMemory,
    description:
      'Persist structured project knowledge in your own sandboxed memory store. Use topic="index" for the concise always-loaded MEMORY.md index, or a lowercase slug for topic notes.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Use "index" for MEMORY.md, or a slug like "api-client" or "architecture".'
        },
        content: {
          type: 'string',
          description: 'Markdown content to persist.'
        }
      },
      required: ['topic', 'content']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.readMemory,
    description: 'Read your own MEMORY.md ("index") or a specific topic note.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Topic slug or "index" for MEMORY.md.'
        }
      },
      required: ['topic']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.listMemories,
    description: 'List all saved memory topics in your own sandboxed memory store.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.deleteMemory,
    description: 'Delete an outdated topic note from your own memory store.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'Topic slug to remove.'
        }
      },
      required: ['topic']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.handoffToAgent,
    description:
      'Hand off a task asynchronously (Async Relay) to another teammate in this Project. Returns immediately so you can finish your current turn cleanly.',
    inputSchema: {
      type: 'object',
      properties: {
        to: {
          type: 'string',
          description: 'Target teammate name from the Project Roster (e.g. "FE", "BE", "QA").'
        },
        title: {
          type: 'string',
          description: 'Short 1-line summary shown on the Thread handoff card.'
        },
        content: {
          type: 'string',
          description: 'Structured Markdown instructions/context delivered as the teammate query.'
        },
        refs: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional workspace file paths, line ranges, or thread note paths.'
        }
      },
      required: ['to', 'title', 'content']
    }
  }
]

export const WORKTREE_COWOO_MCP_TOOL: CowooMcpToolDefinition = {
  name: COWOO_MCP_TOOL_NAMES.setupThreadWorktree,
  description:
    'Provision isolated Git worktrees for selected repositories in the active Thread (available only to the built-in @Cowoo coordinator).',
  inputSchema: {
    type: 'object',
    properties: {
      repos: {
        type: 'array',
        items: { type: 'string' },
        description: 'Repository names in this Project to check out as isolated worktrees.'
      },
      branch_name: {
        type: 'string',
        description: 'Optional Git branch name to create across selected worktrees.'
      }
    },
    required: ['repos']
  }
}
