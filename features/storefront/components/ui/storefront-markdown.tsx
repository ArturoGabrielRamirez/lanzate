import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { StorefrontList } from '@/features/storefront/components/ui/storefront-list'
import { STOREFRONT_MARKDOWN_STYLES as STYLES } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontMarkdownProps } from '@/features/storefront/types/storefront-ui.types'

/**
 * A store's markdown (its sales terms, for example) rendered with the store's own colors.
 *
 * It is a copy of the app's `MarkdownRenderer` (`features/legal`), which paints with the app's
 * palette (`text-foreground`, `bg-muted`, `text-primary`), so a store's terms looked like
 * Lanzate's and not like the store. This one reads `--sf-*` and leaves out the heading ids and
 * the table of contents logic, which the store does not use.
 */
export function StorefrontMarkdown({ content }: StorefrontMarkdownProps) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => (
          <h1 className="mt-8 mb-4 scroll-mt-24 text-2xl font-bold" style={STYLES.heading}>
            {children}
          </h1>
        ),
        h2: ({ children }) => (
          <h2 className="mt-8 mb-3 scroll-mt-24 border-b pb-2 text-lg font-semibold" style={STYLES.headingRule}>
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="mt-5 mb-2 scroll-mt-24 text-base font-semibold" style={STYLES.heading}>
            {children}
          </h3>
        ),
        p: ({ children }) => (
          <p className="mb-4 text-sm leading-relaxed" style={STYLES.body}>
            {children}
          </p>
        ),
        ul: ({ children }) => (
          <StorefrontList muted className="mb-4">
            {children}
          </StorefrontList>
        ),
        ol: ({ children }) => (
          <StorefrontList ordered muted className="mb-4">
            {children}
          </StorefrontList>
        ),
        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
        a: ({ href, children }) => (
          <a
            href={href}
            className="underline underline-offset-4 transition-opacity hover:opacity-80"
            style={STYLES.link}
            target={href?.startsWith('http') ? '_blank' : undefined}
            rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}
          >
            {children}
          </a>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold" style={STYLES.strong}>
            {children}
          </strong>
        ),
        em: ({ children }) => <em className="italic">{children}</em>,
        blockquote: ({ children }) => (
          <blockquote className="my-4 border-l-4 pl-4 italic" style={STYLES.quote}>
            {children}
          </blockquote>
        ),
        code: ({ children }) => (
          <code className="rounded px-1.5 py-0.5 font-mono text-xs" style={STYLES.code}>
            {children}
          </code>
        ),
        hr: () => <hr className="my-6" style={STYLES.rule} />,
        table: ({ children }) => (
          <div className="my-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm">{children}</table>
          </div>
        ),
        th: ({ children }) => (
          <th className="border px-3 py-2 text-left text-xs font-semibold" style={STYLES.tableHead}>
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="border px-3 py-2 text-xs" style={STYLES.tableCell}>
            {children}
          </td>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  )
}
