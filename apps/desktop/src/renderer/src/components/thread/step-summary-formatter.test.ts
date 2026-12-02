import { createInstance } from 'i18next'
import { expect, it } from 'vitest'
import catalog from '../../../../shared/i18n/locales/en.json'
import { buildTraceSummary, formatDuration, formatToolStepLabel } from './step-summary-formatter'

it('uses elapsed whole seconds across minute boundaries', () => {
  expect([0, 999, 59999, 60000, 61500].map(formatDuration)).toEqual([
    '0s',
    '0s',
    '59s',
    '1m',
    '1m 1s'
  ])
})

it('reports failed memory writes from stored turns without claiming success', async () => {
  const i18n = createInstance()
  await i18n.init({ lng: 'en', resources: { en: { translation: catalog } } })
  const failed = {
    kind: 'tool',
    name: 'write_memory',
    toolCallId: 'm',
    status: 'error',
    startedAt: 0
  } as const
  expect(formatToolStepLabel(failed, i18n.t)).toBe('Failed to save agent memory')
  expect(buildTraceSummary([failed], false, i18n.t)).toBe('Failed to save agent memory')
  expect(buildTraceSummary([{ ...failed, status: 'ok' }, failed], false, i18n.t)).toBe(
    'Updated memory · Failed to save agent memory'
  )
})
