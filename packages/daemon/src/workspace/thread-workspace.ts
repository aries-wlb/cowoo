import type { Project, Thread } from '@cowoo/shared'
import { projectWorkspaceDir, threadWorkspaceDir, type CowooPaths } from '../paths/cowoo-paths.js'

export function fileWorkspace(paths: CowooPaths, project: Project, thread: Thread | null) {
  if (thread?.workspaceMode === 'worktree') {
    return {
      root: threadWorkspaceDir(paths, thread.id),
      mounts: thread.worktrees.map((wt) => ({ name: wt.repoName, path: wt.path }))
    }
  }
  return { root: projectWorkspaceDir(paths, project.id), mounts: project.repos }
}
