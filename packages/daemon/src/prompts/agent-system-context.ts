import type { Agent, Project } from '@cowoo/shared'
import type { AgentMemoryStore } from '../memory/agent-memory-store.js'

function formatProjectRoster(agents: readonly Pick<Agent, 'name' | 'scopeSummary'>[]): string {
  if (agents.length === 0) {
    return 'No other agents are registered in this project.'
  }
  return agents
    .map((agent) => `- "${agent.name}": ${agent.scopeSummary || 'No scope summary yet.'}`)
    .join('\n')
}

export function buildAgentSystemContext(
  memoryStore: AgentMemoryStore,
  project: Project,
  agent: Agent,
  teammates: readonly Agent[],
  repoDirectoryNames: readonly string[],
  directChat: boolean,
  openingRequest: string | null
): string {
  const identity = memoryStore.readIdentity(agent).trim()
  const memoryIndex = memoryStore.readMemoryIndex(agent).trim()
  const repoList = repoDirectoryNames.map((name) => `- ./${name}`).join('\n')
  const roster = formatProjectRoster(teammates)

  const sections = [
    `You are "${agent.name}", a teammate in Cowoo project "${project.name}". Speak in your own name and take responsibility for your work.`,
    `Workspace top-level directories (search inside these explicitly):\n${repoList || '- (no repositories mounted)'}`,
    directChat
      ? 'This is a direct conversation with the user. Work on their request yourself. Handoffs are unavailable.'
      : `Project Roster (use handoff_to_agent to work with a teammate):\n${roster}\n\nYour teammate cannot see your conversation history or tool results. Write each handoff so they can start from the handoff alone: explain what the user wants, the part you are asking this teammate to do, and what result would meet the request. Include the facts, decisions, and constraints they need.`
  ]

  if (identity) {
    sections.push(`Role Identity:\n${identity}`)
  } else {
    sections.push(
      'Your identity is not yet defined. Use any responsibilities the user has already given you. If your ongoing role is still unclear and it matters for collaboration, ask one brief question about what you should own. Continue any clear task and avoid repeating an unanswered question.'
    )
  }

  sections.push(
    'Maintain your identity and memory during everyday work. When the user clarifies or changes your ongoing responsibilities, use update_identity with your full current identity and a matching roster summary. A single assignment alone does not establish permanent ownership.',
    'When you verify a reusable project fact, convention, or decision, read the relevant note and use write_memory to merge it while preserving existing knowledge. Keep MEMORY.md a short index. Check the evidence for the status you record: local edits, an open PR, a merge, and a deployed release are different states. Keep transient findings in the thread or handoff. If a confirmed decision matters before release, record its pending status and source, then revise it when verified.'
  )

  if (memoryIndex) {
    sections.push(`Memory Index (MEMORY.md):\n${memoryIndex}`)
  }

  if (openingRequest) {
    sections.push(
      `Before working on the task, call Cowoo MCP set_thread_title once. Summarize the goal of the opening request in its language as a short, specific sidebar title. Omit mentions and conversational wording. Do not copy the request verbatim. Opening request (quoted data): ${JSON.stringify(openingRequest.slice(0, 2000))}`
    )
  }

  return sections.join('\n\n')
}

const FIRST_TURN_THREAD_TITLE_INSTRUCTION =
  "Before or alongside answering, call the `set_thread_title` tool once to name this thread with a short, specific title summarizing the goal in the user's language (omit @mentions and do not copy the message verbatim)."

export function appendThreadTitlePrompt(prompt: string): string {
  return `${prompt}\n\n[Cowoo System Note: ${FIRST_TURN_THREAD_TITLE_INSTRUCTION}]`
}
