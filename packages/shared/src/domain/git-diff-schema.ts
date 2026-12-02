import { z } from 'zod'
import { WorkspaceModeSchema } from './project-schema.js'

export const GitFileStatusSchema = z.enum(['modified', 'added', 'deleted', 'renamed', 'untracked'])
export type GitFileStatus = z.infer<typeof GitFileStatusSchema>

export const GitDiffFileSchema = z.object({
  path: z.string().min(1),
  status: GitFileStatusSchema,
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  patch: z.string(),
  truncated: z.boolean().default(false)
})
export type GitDiffFile = z.infer<typeof GitDiffFileSchema>

export const RepoGitDiffSchema = z.object({
  repoName: z.string().min(1),
  repoPath: z.string().min(1),
  branch: z.string().nullable(),
  files: z.array(GitDiffFileSchema)
})
export type RepoGitDiff = z.infer<typeof RepoGitDiffSchema>

export const ThreadGitDiffResponseSchema = z.object({
  threadId: z.string().min(1),
  workspaceMode: WorkspaceModeSchema,
  totalFiles: z.number().int().nonnegative(),
  repos: z.array(RepoGitDiffSchema)
})
export type ThreadGitDiffResponse = z.infer<typeof ThreadGitDiffResponseSchema>
