import { CreateAgentBatchInputSchema, CreateManagedAgentInputSchema } from '@cowoo/shared'
import { z } from 'zod'
import { COWOO_MCP_TOOL_NAMES } from '../mcp/cowoo-mcp-contract.js'

export interface CowooMcpToolDefinition {
  readonly name: string
  readonly description: string
  readonly inputSchema: Record<string, unknown>
}

export const BASE_COWOO_MCP_TOOLS: readonly CowooMcpToolDefinition[] = [
  {
    name: COWOO_MCP_TOOL_NAMES.setThreadTitle,
    description:
      'Name this task thread with a brief summary of its opening request in the user’s language.',
    inputSchema: {
      type: 'object',
      properties: { title: { type: 'string', minLength: 1, maxLength: 120 } },
      required: ['title']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.updateIdentity,
    description:
      'Save your full current role identity and one-line roster summary when your ongoing responsibilities become clear or change.',
    inputSchema: {
      type: 'object',
      properties: {
        scope_summary: {
          type: 'string',
          description: 'Concise 1-line summary (<= 160 chars) of what you own in this project.'
        },
        identity_md: {
          type: 'string',
          description:
            'Full Markdown describing your responsibilities, boundaries, and conventions.'
        }
      },
      required: ['scope_summary', 'identity_md']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.writeMemory,
    description:
      'Save the full updated note for a topic, preserving relevant existing entries. Use topic="index" for the concise MEMORY.md index, or a lowercase slug for a durable project note.',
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
      'Give a task to a named teammate. Put the instructions, context, and references in the tool arguments. After success, conclude your turn with one short sentence in the user’s language: “I handed the task to @Name.” Omit queue mechanics and promises of a later reply. If the call fails, report the actual blocker.',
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
          description:
            "Self-contained brief for the recipient. State the user's goal, the requested action and deliverable, and relevant constraints. Summarize what you already checked, what the evidence shows, and what remains uncertain. Put exact file paths, line numbers, or notes in refs and explain why they matter here."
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

export const CREATE_AGENT_COWOO_MCP_TOOL: CowooMcpToolDefinition = {
  name: COWOO_MCP_TOOL_NAMES.createAgent,
  description:
    'Create approved teammates in the current project. Supply one definition directly, or pass an agents array containing the entire team in one call. Each definition needs a distinct name, scope_summary and identity_md. The engine defaults to your engine and the model defaults to the selected engine’s configured model.',
  inputSchema: z.toJSONSchema(
    CreateManagedAgentInputSchema.partial().extend(CreateAgentBatchInputSchema.partial().shape),
    { io: 'input' }
  )
}

export const SESSION_CONTEXT_COWOO_MCP_TOOLS: readonly CowooMcpToolDefinition[] = [
  {
    name: COWOO_MCP_TOOL_NAMES.readSessionContext,
    description:
      'Read turns from a live referenced session (internal Cowoo thread or external Codex/Cursor/Antigravity/Claude session). Use mode="outline" to scan all turns, "recent" for latest turns, or "range" with start_turn (1-based). Never recursively expands nested session references.',
    inputSchema: {
      type: 'object',
      properties: {
        session_ref: {
          type: 'string',
          description:
            'Session reference key from the prompt (e.g. "codex:01a1..." or "cowoo:<threadId>").'
        },
        mode: {
          type: 'string',
          enum: ['outline', 'recent', 'range'],
          description: 'Reading mode: "outline", "recent" (default), or "range".'
        },
        start_turn: {
          type: 'integer',
          minimum: 1,
          description: '1-based starting turn index when mode="range".'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 40,
          description: 'Maximum number of turns to return (default 12).'
        },
        include_tool_output: {
          type: 'boolean',
          description: 'Set true only when detailed tool output is specifically required.'
        }
      },
      required: ['session_ref']
    }
  },
  {
    name: COWOO_MCP_TOOL_NAMES.searchSessionContext,
    description:
      'Search inside a live referenced session for a keyword or phrase and return matching turn snippets.',
    inputSchema: {
      type: 'object',
      properties: {
        session_ref: {
          type: 'string',
          description: 'Session reference key (e.g. "codex:01a1..." or "cowoo:<threadId>").'
        },
        query: {
          type: 'string',
          description: 'Keyword or phrase to search inside the referenced session.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 25,
          description: 'Maximum number of matching turns to return (default 10).'
        }
      },
      required: ['session_ref', 'query']
    }
  }
]

export const WORKTREE_COWOO_MCP_TOOL: CowooMcpToolDefinition = {
  name: COWOO_MCP_TOOL_NAMES.setupThreadWorktree,
  description:
    'Provision isolated Git worktrees on demand for selected repositories in the active task Thread.',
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
        description:
          'Short Git branch name describing the current work (e.g. fix-login-redirect). Call separately for repositories that need different branch names. Existing worktrees keep their branches.'
      }
    },
    required: ['repos', 'branch_name']
  }
}
