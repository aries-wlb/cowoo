import { z } from 'zod'
import { SupportedUiLocaleSchema } from '../i18n/ui-locale.js'

export const PROJECT_MANAGER_NAME = 'Lead'

export const WorkspaceModeSchema = z.enum(['local', 'worktree'])
export type WorkspaceMode = z.infer<typeof WorkspaceModeSchema>

export const ProjectRepoSchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
  isGit: z.boolean()
})
export type ProjectRepo = z.infer<typeof ProjectRepoSchema>

export const ProjectSchema = z.object({
  managerAgentId: z.string().min(1).optional(),
  id: z.string().min(1),
  name: z.string().min(1),
  repos: z.array(ProjectRepoSchema),
  defaultWorkspaceMode: WorkspaceModeSchema,
  createdAt: z.number().int(),
  updatedAt: z.number().int()
})
export type Project = z.infer<typeof ProjectSchema>

export const CreateProjectInputSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    repoPaths: z.array(z.string().trim().min(1)),
    defaultWorkspaceMode: WorkspaceModeSchema.default('local'),
    onboarding: z
      .object({
        language: SupportedUiLocaleSchema,
        emptyWelcome: z.string().trim().min(1).max(2000),
        reviewWelcome: z.string().trim().min(1).max(2000)
      })
      .optional()
  })
  .superRefine((data, ctx) => {
    if (data.defaultWorkspaceMode === 'local' && data.repoPaths.length > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['repoPaths'],
        message: 'Local mode supports at most one linked folder.'
      })
    }
  })
export type CreateProjectInput = z.infer<typeof CreateProjectInputSchema>

export const UpdateProjectInputSchema = z
  .object({
    managerAgentId: z.string().min(1).optional(),
    name: z.string().trim().min(1).max(80).optional(),
    repoPaths: z.array(z.string().trim().min(1)).optional(),
    defaultWorkspaceMode: WorkspaceModeSchema.optional()
  })
  .superRefine((data, ctx) => {
    if (data.defaultWorkspaceMode === 'local' && data.repoPaths && data.repoPaths.length > 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['repoPaths'],
        message: 'Local mode supports at most one linked folder.'
      })
    }
  })
export type UpdateProjectInput = z.infer<typeof UpdateProjectInputSchema>

export const InspectPathsInputSchema = z.object({
  paths: z.array(z.string().trim().min(1)).min(1)
})
export type InspectPathsInput = z.infer<typeof InspectPathsInputSchema>
