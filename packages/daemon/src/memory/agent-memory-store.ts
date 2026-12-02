import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Agent } from '@cowoo/shared'
import { agentRootDir, type CowooPaths } from '../paths/cowoo-paths.js'

const TOPIC_SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/

export class AgentMemoryStore {
  constructor(private readonly paths: CowooPaths) {}

  private resolveAgentMemoryDir(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>): string {
    return join(agentRootDir(this.paths, agent.scope, agent.id, agent.projectId), 'memory')
  }

  private resolveTopicFile(
    agent: Pick<Agent, 'id' | 'scope' | 'projectId'>,
    topic: string
  ): string {
    const normalized = topic.trim().toLowerCase()
    if (!TOPIC_SLUG_PATTERN.test(normalized)) {
      throw new Error(`Invalid memory topic name: ${topic}`)
    }
    const memoryDir = this.resolveAgentMemoryDir(agent)
    const targetPath = resolve(memoryDir, `${normalized}.md`)
    const rel = relative(memoryDir, targetPath)
    if (rel.startsWith('..') || rel.includes('/') || rel.includes('\\')) {
      throw new Error(`Memory path escapes agent sandbox: ${topic}`)
    }
    return targetPath
  }

  readIdentity(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>): string {
    const dir = agentRootDir(this.paths, agent.scope, agent.id, agent.projectId)
    const file = identityFile(dir)
    return existsSync(file) ? readFileSync(file, 'utf8') : ''
  }

  writeIdentity(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>, content: string): void {
    const dir = agentRootDir(this.paths, agent.scope, agent.id, agent.projectId)
    mkdirSync(dir, { recursive: true })
    writeFileSync(identityFile(dir), content, 'utf8')
  }

  readMemoryIndex(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>): string {
    const file = join(this.resolveAgentMemoryDir(agent), 'MEMORY.md')
    return existsSync(file) ? readFileSync(file, 'utf8') : ''
  }

  writeMemoryIndex(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>, content: string): void {
    const dir = this.resolveAgentMemoryDir(agent)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'MEMORY.md'), content, 'utf8')
  }

  writeTopicMemory(
    agent: Pick<Agent, 'id' | 'scope' | 'projectId'>,
    topic: string,
    content: string
  ): void {
    const file = this.resolveTopicFile(agent, topic)
    mkdirSync(this.resolveAgentMemoryDir(agent), { recursive: true })
    writeFileSync(file, content, 'utf8')
  }

  readTopicMemory(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>, topic: string): string | null {
    const file = this.resolveTopicFile(agent, topic)
    return existsSync(file) ? readFileSync(file, 'utf8') : null
  }

  listTopics(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>): string[] {
    const dir = this.resolveAgentMemoryDir(agent)
    if (!existsSync(dir)) {
      return []
    }
    return readdirSync(dir)
      .filter((name) => name.endsWith('.md') && name !== 'MEMORY.md')
      .map((name) => name.slice(0, -3))
      .toSorted()
  }

  deleteTopicMemory(agent: Pick<Agent, 'id' | 'scope' | 'projectId'>, topic: string): boolean {
    const file = this.resolveTopicFile(agent, topic)
    if (!existsSync(file)) {
      return false
    }
    rmSync(file)
    return true
  }
}

function identityFile(dir: string): string {
  const file = join(dir, 'IDENTITY.md')
  const legacy = join(dir, 'identity.md')
  if (existsSync(legacy)) {
    // Directory entries preserve the actual spelling on case-insensitive volumes.
    const names = readdirSync(dir)
    if (names.includes('identity.md') && !names.includes('IDENTITY.md')) renameSync(legacy, file)
  }
  return file
}
