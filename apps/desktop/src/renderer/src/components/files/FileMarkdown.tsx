import { memo, useMemo } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { MarkdownCode } from './MarkdownCode'
import { WorkspaceImage } from './WorkspaceImage'
import { markdownLinkUrl, WorkspaceLink } from './WorkspaceLink'
import type { BrowserWorkspace } from './use-workspace-file-request'

const plugins = [remarkGfm]
export const FileMarkdown = memo(function FileMarkdown({
  text,
  path,
  projectId,
  threadId
}: BrowserWorkspace & { text: string; path: string }) {
  const components = useMemo<Components>(() => {
    const workspace = { projectId, threadId }
    return {
      table: ({ children }) => (
        <div className="overflow-x-auto">
          <table>{children}</table>
        </div>
      ),
      code: ({ className, children }) =>
        className?.startsWith('language-') && typeof children === 'string' ? (
          <MarkdownCode key={children} text={children} language={className.slice(9)} />
        ) : (
          <code>{children}</code>
        ),
      img: ({ src, alt }) => (
        <WorkspaceImage
          workspace={workspace}
          sourceFile={path}
          src={typeof src === 'string' ? src : ''}
          alt={alt}
        />
      ),
      a: ({ href, children }) => (
        <WorkspaceLink workspace={workspace} sourceFile={path} href={href}>
          {children}
        </WorkspaceLink>
      )
    }
  }, [projectId, threadId, path])
  return (
    <article className="prose-cowoo chat-content select-text break-words p-4">
      <Markdown remarkPlugins={plugins} components={components} urlTransform={markdownLinkUrl}>
        {text}
      </Markdown>
    </article>
  )
})
