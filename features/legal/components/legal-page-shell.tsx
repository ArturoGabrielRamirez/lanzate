'use client';

import { FileText } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';
import type { LegalPageShellProps } from '@/features/legal/types/legal-content.types';
import { parseHeadings } from '@/features/legal/utils/parse-headings';

function LegalPageShell({ title, content, emptyMessage }: LegalPageShellProps) {
    const t = useTranslations('legal.pageShell');
    const locale = useLocale();

    if (!content?.content) {
        return (
            <section className="container mx-auto px-4 pt-20 md:pt-24 w-full">
                <Item
                    className="flex flex-col gap-2 border-dashed opacity-50 hover:opacity-100 transition-all"
                    variant="default"
                    layout="vertical"
                    icon={<FileText className="h-4 w-4" />}
                    label={t('emptyTitle')}
                    description={emptyMessage ?? t('emptyMessage')}
                    iconVariant="primary"
                    size="lg"
                />
            </section>
        );
    }

    const headings = parseHeadings(content.content);

    return (
        <section className="container mx-auto px-4 pt-20 md:pt-24 pb-16 w-full">
            {/* Page header */}
            <div className="flex flex-col gap-1 mb-8">
                <div className="flex items-center gap-2 text-primary">
                    <FileText className="h-5 w-5 shrink-0" />
                    <h1 className="text-2xl font-bold uppercase tracking-wide">{title}</h1>
                </div>
                <p className="text-xs text-muted-foreground pl-7">
                    {t('versionLabel')} <strong>{content.version}</strong>
                    {content.publishedAt && (
                        <> · {t('publishedAtLabel')} <strong>{new Date(content.publishedAt).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' })}</strong></>
                    )}
                </p>
            </div>

            {headings.length > 0 ? (
                /* Two-column layout: sticky TOC + content */
                <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10 items-start">
                    {/* Sticky TOC */}
                    <nav aria-label={t('tocAriaLabel')} className="hidden lg:block sticky top-24 self-start">
                        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">
                            {t('tocTitle')}
                        </p>
                        <ul className="space-y-1">
                            {headings.map((h) => (
                                <li key={h.slug}>
                                    <a
                                        href={`#${h.slug}`}
                                        className={`block text-xs leading-snug transition-colors hover:text-primary text-muted-foreground ${h.level === 3 ? 'pl-3 border-l border-border' : ''}`}
                                    >
                                        {h.text}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    {/* Markdown content */}
                    <div className="min-w-0">
                        <MarkdownRenderer content={content.content} />
                    </div>
                </div>
            ) : (
                /* No headings — single column */
                <MarkdownRenderer content={content.content} />
            )}
        </section>
    );
}

export { LegalPageShell };
