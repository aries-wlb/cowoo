import { LanguageDescription } from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { classHighlighter, highlightTree } from '@lezer/highlight'
import { useEffect, useRef, useState, type ReactNode } from 'react'

export function MarkdownCode({ text, language }: { text: string; language: string }) {
  const element = useRef<HTMLElement>(null)
  const [tokens, setTokens] = useState<ReactNode>(null)
  useEffect(() => {
    const description = LanguageDescription.matchLanguageName(languages, language)
    if (!element.current || !description) return
    let current = true
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        void description
          .load()
          .then(({ language: syntax }) => {
            if (!current) return
            const parts: ReactNode[] = []
            let end = 0
            highlightTree(syntax.parser.parse(text), classHighlighter, (from, to, classes) => {
              parts.push(
                text.slice(end, from),
                <span key={from} className={classes}>
                  {text.slice(from, to)}
                </span>
              )
              end = to
            })
            parts.push(text.slice(end))
            setTokens(parts)
          })
          .catch(() => {})
      },
      { rootMargin: '150px' }
    )
    observer.observe(element.current)
    return () => {
      current = false
      observer.disconnect()
    }
  }, [text, language])
  return <code ref={element}>{tokens ?? text}</code>
}
