import type { Agent, AgentPermissionMode } from '@cowoo/shared'
import { useCallback, useState } from 'react'
import { useWorkspaceStore } from '@/state/workspace-store'

export function useComposerAgentOptions(
  projectId: string,
  setSendError: (message: string) => void
) {
  const updateAgentOptions = useWorkspaceStore((s) => s.updateAgentOptions)
  const [savingOptions, setSavingOptions] = useState(false)
  const changeOptions = useCallback(
    async (agent: Agent, patch: Parameters<typeof updateAgentOptions>[2]) => {
      setSavingOptions(true)
      try {
        await updateAgentOptions(agent.id, projectId, patch)
      } catch (error) {
        setSendError(error instanceof Error ? error.message : String(error))
      } finally {
        setSavingOptions(false)
      }
    },
    [projectId, updateAgentOptions, setSendError]
  )

  const onChangeModel = useCallback(
    (agent: Agent, model: string | null) => void changeOptions(agent, { model }),
    [changeOptions]
  )
  const onPermission = useCallback(
    (agent: Agent, permissionMode: AgentPermissionMode | null) =>
      void changeOptions(agent, { permissionMode }),
    [changeOptions]
  )
  return { savingOptions, onChangeModel, onPermission }
}
