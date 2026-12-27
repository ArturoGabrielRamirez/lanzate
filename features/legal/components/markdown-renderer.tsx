'use client';

import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { Text } from '@/features/global/components/typography/text/text';
import type { MarkdownRendererProps } from '@/features/legal/types/legal-content.types';
import { headingSlugsByLine, slugify } from '@/features/legal/utils/parse-headings';

function MarkdownRenderer({ content, idPrefix = '' }: MarkdownRendererProps) {
    // Unique slug per heading, keyed by source line, so repeated titles get distinct
    // DOM ids that match the ones used by the table of contents.
    const slugsByLine = useMemo(() => headingSlugsByLine(content), [content]);

    const headingId = (
        node: { position?: { start: { line: number } } } | undefined,
        children: React.ReactNode,
    ) => `${idPrefix}${slugsByLine.get(node?.position?.start.line ?? -1) ?? slugify(String(children))}`;

    return (
        <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
                h1: ({ node, children }) => (
                    <h1
                        id={headingId(node, children)}
                        className="text-2xl font-bold mt-8 mb-4 text-foreground scroll-mt-24"
                    >
                        {children}
                    </h1>
                ),
                h2: ({ node, children }) => (
                    <h2
                        id={headingId(node, children)}
                        className="text-lg font-semibold mt-8 mb-3 text-foreground scroll-mt-24 border-b border-border pb-2"
                    >
                        {children}
                    </h2>
                ),
                h3: ({ node, children }) => (
                    <h3
                        id={headingId(node, children)}
                        className="text-base font-semibold mt-5 mb-2 text-foreground scroll-mt-24"
                    >
                        {children}
                    </h3>
                ),
                p: ({ children }) => (
                    <Text size="xs" leading="relaxed" className="mb-4">{children}</Text>
                ),
                ul: ({ children }) => (
                    <ul className="list-disc list-outside pl-5 space-y-1 mb-4 text-sm text-muted-foreground">
                        {children}
                    </ul>
                ),
                ol: ({ children }) => (
                    <ol className="list-decimal list-outside pl-5 space-y-1 mb-4 text-sm text-muted-foreground">
                        {children}
                    </ol>
                ),
                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                a: ({ href, children }) => (
                    <a
                        href={href}
                        className="text-primary underline underline-offset-4 hover:text-primary/80 transition-colors"
                        target={href?.startsWith('http') ? '_blank' : undefined}
                        rel={href?.startsWith('http') ? 'noopener noreferrer' : undefined}
                    >
                        {children}
                    </a>
                ),
                strong: ({ children }) => (
                    <strong className="font-semibold text-foreground">{children}</strong>
                ),
                em: ({ children }) => <em className="italic">{children}</em>,
                blockquote: ({ children }) => (
                    <blockquote className="border-l-4 border-primary/30 pl-4 my-4 text-muted-foreground italic">
                        {children}
                    </blockquote>
                ),
                code: ({ children }) => (
                    <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-foreground">
                        {children}
                    </code>
                ),
                hr: () => <hr className="border-border my-6" />,
                table: ({ children }) => (
                    <div className="overflow-x-auto my-4">
                        <table className="w-full text-sm border-collapse">{children}</table>
                    </div>
                ),
                th: ({ children }) => (
                    <th className="border border-border bg-muted px-3 py-2 text-left font-semibold text-foreground text-xs">
                        {children}
                    </th>
                ),
                td: ({ children }) => (
                    <td className="border border-border px-3 py-2 text-muted-foreground text-xs">
                        {children}
                    </td>
                ),
            }}
        >
            {content}
        </ReactMarkdown>
    );
}

export { MarkdownRenderer };
