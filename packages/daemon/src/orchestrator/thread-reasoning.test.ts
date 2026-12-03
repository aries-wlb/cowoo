import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AutomationScheduler } from '../automations/automation-scheduler.js'
import { AutomationStore } from '../automations/automation-store.js'
import { CowooDatabase } from '../db/cowoo-database.js'
import { ProjectRepository } from '../db/project-repository.js'
import { CodexAppServerAdapter } from '../engines/codex-app-server-adapter.js'
import type { AgentTurnInput } from '../engines/engine-adapter-contract.js'
import { AgentMemoryStore } from '../memory/agent-memory-store.js'
import { resolveCowooPaths } from '../paths/cowoo-paths.js'
import { EngineSettingsStore } from '../settings/engine-settings-store.js'
import { ThreadTurnRunner } from './thread-turn-runner.js'

const firstModel = 'first-model'
const secondModel = 'second-model'
const low = { model: firstModel, effort: 'low' }
const high = { model: firstModel, effort: 'high' }
const secondHigh = { model: secondModel, effort: 'high' }

let directory: string
let database: CowooDatabase

function writeCatalog() {
  writeFileSync(
    join(directory, 'models_cache.json'),
    JSON.stringify({
      models: [
        { slug: firstModel, supported_reasoning_levels: [{ effort: 'low' }, { effort: 'high' }] },
        { slug: secondModel, supported_reasoning_levels: [{ effort: 'high' }] }
      ]
    })
  )
}

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'cowoo-reasoning-'))
  vi.stubEnv('CODEX_HOME', directory)
  writeFileSync(join(directory, 'config.toml'), `model = "${firstModel}"\n`)
  writeCatalog()
  database = new CowooDatabase(join(directory, 'cowoo.db'))
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  database.close()
  rmSync(directory, { recursive: true, force: true })
})

function setup() {
  const paths = resolveCowooPaths(join(directory, 'cowoo'))
  const memoryStore = new AgentMemoryStore(paths)
  const engineSettingsStore = new EngineSettingsStore(paths)
  const repository = new ProjectRepository(database.db, paths, memoryStore, engineSettingsStore)
  const project = repository.createProject({
    name: 'Demo',
    repoPaths: [],
    defaultWorkspaceMode: 'local'
  })
  const common = {
    scope: 'project' as const,
    projectId: project.id,
    engine: 'codex' as const,
    config: {}
  }
  const a = repository.createAgent({ ...common, name: 'First', model: firstModel, reasoning: low })
  const b = repository.createAgent({ ...common, name: 'Second', model: secondModel })
  const thread = repository.createThread({ projectId: project.id })
  const runner = new ThreadTurnRunner({
    db: database.db,
    paths,
    repository,
    memoryStore,
    engineSettingsStore,
    getDaemonUrl: () => 'http://127.0.0.1:4319',
    daemonToken: 'test-token',
    broadcast: () => {}
  })
  return { a, b, thread, paths, repository, runner, engineSettingsStore }
}

it('passes per-recipient reasoning to idle and queued adapters and preserves the legacy single-recipient input', async () => {
  const { runner, thread, a, b } = setup()
  const gates = new Map<string, () => void>()
  const adapter = vi
    .spyOn(CodexAppServerAdapter.prototype, 'runTurn')
    .mockImplementation(async function* (input: AgentTurnInput) {
      if (input.prompt.startsWith('Hold')) {
        await new Promise<void>((resolve) => {
          gates.set(input.model!, resolve)
          input.signal.addEventListener('abort', () => resolve(), { once: true })
        })
      }
      yield { type: 'turn_complete' }
    })
  const steer = vi.spyOn(CodexAppServerAdapter.prototype, 'steerTurn').mockResolvedValue(true)
  const send = (targetAgentId: string, content: string) => ({
    threadId: thread.id,
    targetAgentId,
    content
  })

  try {
    expect(() =>
      runner.sendUserMessage({
        ...send(a.id, 'Reject'),
        targetAgentIds: [a.id, b.id],
        reasoningByAgentId: { [a.id]: high, [b.id]: { model: secondModel, effort: 'low' } }
      })
    ).toThrow('no longer supports')
    expect(() =>
      runner.sendUserMessage({
        ...send(a.id, 'Reject'),
        reasoningByAgentId: { [b.id]: secondHigh }
      })
    ).toThrow('must target a message recipient')
    expect(runner.listThreadMessages(thread.id)).toEqual([])
    expect(adapter).not.toHaveBeenCalled()

    runner.sendUserMessage({ ...send(a.id, 'Hold'), reasoning: high })
    await vi.waitFor(() => expect(gates.has(firstModel)).toBe(true))
    expect(adapter.mock.calls[0]?.[0]).toMatchObject(high)
    const result = runner.sendUserMessage({
      ...send(a.id, 'Multi'),
      targetAgentIds: [a.id, b.id],
      reasoning: { model: 'ignored-legacy-model', effort: 'low' },
      reasoningByAgentId: { [a.id]: low, [b.id]: secondHigh }
    })
    expect(result.agentMessages.map((message) => message.senderAgentId)).toEqual([b.id])
    expect(result.queuedItems).toMatchObject([{ targetAgentId: a.id, reasoning: low }])
    expect(adapter.mock.calls[1]?.[0]).toMatchObject(secondHigh)

    await runner.steerQueuedTurn(thread.id, result.queuedItems[0]!.id)
    await vi.waitFor(() => expect(adapter.mock.calls[2]?.[0]).toMatchObject(low))
    expect(steer).not.toHaveBeenCalled()

    expect(() => runner.sendUserMessage({ ...send(b.id, 'Wrong model'), reasoning: high })).toThrow(
      'no longer supports'
    )
  } finally {
    runner.abortThread(thread.id)
    await vi.waitFor(() =>
      expect(runner.listThreadMessages(thread.id).some((m) => m.status === 'streaming')).toBe(false)
    )
  }
})

it('revalidates queued preferences against a changed model and inherits the matching engine setting', async () => {
  const { runner, thread, a, repository, engineSettingsStore } = setup()
  let finish: (() => void) | undefined
  const adapter = vi
    .spyOn(CodexAppServerAdapter.prototype, 'runTurn')
    .mockImplementation(async function* (input) {
      if (input.prompt.startsWith('Hold')) {
        await new Promise<void>((resolve) => {
          finish = resolve
          input.signal.addEventListener('abort', () => resolve(), { once: true })
        })
      }
      yield { type: 'turn_complete' }
    })
  const send = (content: string) => ({ threadId: thread.id, targetAgentId: a.id, content })
  try {
    engineSettingsStore.update('codex', { defaultModel: secondModel, defaultReasoning: secondHigh })
    runner.sendUserMessage(send('Hold'))
    await vi.waitFor(() => expect(finish).toBeDefined())
    expect(adapter.mock.calls[0]?.[0]).toMatchObject(low)
    runner.sendUserMessage({ ...send('Queued'), reasoning: high })
    expect(repository.updateAgentConfig(a.id, { model: secondModel })?.reasoning).toBeNull()
    finish?.()
    await vi.waitFor(() => expect(adapter.mock.calls[1]?.[0]).toMatchObject(secondHigh))
  } finally {
    runner.abortThread(thread.id)
    await vi.waitFor(() =>
      expect(runner.listThreadMessages(thread.id).some((m) => m.status === 'streaming')).toBe(false)
    )
  }
})

it('reloads agent, engine and automation settings and applies automation reasoning in manual and scheduled runs', async () => {
  const { a, paths, engineSettingsStore } = setup()
  engineSettingsStore.update('codex', { defaultReasoning: low })
  const store = new AutomationStore(database.db, engineSettingsStore)
  const created = store.create({
    name: 'Daily',
    prompt: 'Review',
    engine: 'codex',
    schedule: '@daily',
    reasoning: high
  })

  database.close()
  database = new CowooDatabase(join(directory, 'cowoo.db'))
  const reloadedSettings = new EngineSettingsStore(paths)
  const reloadedRepository = new ProjectRepository(database.db, paths, undefined, reloadedSettings)
  const reloadedStore = new AutomationStore(database.db, reloadedSettings)
  expect(reloadedRepository.getAgentById(a.id)?.reasoning).toEqual(low)
  expect(reloadedSettings.get('codex').defaultReasoning).toEqual(low)
  expect(reloadedStore.get(created.id)?.reasoning).toEqual(high)
  expect(() =>
    reloadedRepository.updateAgentConfig(a.id, {
      reasoning: { model: firstModel, effort: 'invalid' }
    })
  ).toThrow('no longer supports')
  expect(() => reloadedSettings.update('claude', { defaultReasoning: high })).toThrow(
    'no longer supports'
  )
  expect(() => reloadedStore.update(created.id, { model: secondModel, reasoning: high })).toThrow(
    'no longer supports'
  )
  expect(reloadedStore.get(created.id)?.reasoning).toEqual(high)

  const adapter = vi
    .spyOn(CodexAppServerAdapter.prototype, 'runTurn')
    .mockImplementation(async function* () {
      yield { type: 'turn_complete' }
    })
  const scheduler = new AutomationScheduler({
    store: reloadedStore,
    repository: reloadedRepository,
    paths,
    engineSettingsStore: reloadedSettings,
    broadcast: () => {}
  })
  const manual = scheduler.runNow(created.id)
  await vi.waitFor(() => expect(reloadedStore.getRun(manual.run.id)?.status).toBe('done'))
  expect(adapter.mock.calls[0]?.[0]).toMatchObject(high)

  const cleared = reloadedStore.update(created.id, { reasoning: null })!
  scheduler.tick(cleared.nextRunAt!)
  await vi.waitFor(() => expect(reloadedStore.get(created.id)?.lastRunStatus).toBe('done'))
  expect(adapter.mock.calls[1]?.[0]).toMatchObject(low)

  reloadedStore.update(created.id, { reasoning: high })
  expect(reloadedStore.update(created.id, { model: secondModel })?.reasoning).toBeNull()
  const switched = scheduler.runNow(created.id)
  await vi.waitFor(() => expect(reloadedStore.getRun(switched.run.id)?.status).toBe('done'))
  expect(adapter.mock.calls[2]?.[0]).toMatchObject({ model: secondModel })
  expect(adapter.mock.calls[2]?.[0].effort).toBeUndefined()

  reloadedStore.update(created.id, { model: firstModel, reasoning: high })
  rmSync(join(directory, 'models_cache.json'))
  const stale = scheduler.runNow(created.id)
  await vi.waitFor(() => expect(reloadedStore.getRun(stale.run.id)?.status).toBe('done'))
  expect(adapter.mock.calls[3]?.[0]).toMatchObject({ model: firstModel })
  expect(adapter.mock.calls[3]?.[0].effort).toBeUndefined()

  expect(reloadedRepository.updateAgentConfig(a.id, { name: 'Renamed' })?.reasoning).toEqual(low)
  expect(
    reloadedSettings.update('codex', { defaultModel: secondModel }).defaultReasoning
  ).toBeUndefined()
  expect(reloadedRepository.updateAgentConfig(a.id, { engine: 'claude' })?.reasoning).toBeNull()
})
