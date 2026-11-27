'use client';

import { FileText } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame';
import { MotionScope } from '@/features/landing/components/industrial/motion-scope';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';
import type { LegalPageShellProps } from '@/features/legal/types/legal-content.types';
import { parseHeadings } from '@/features/legal/utils/parse-headings';

function LegalPageShell({ title, content, emptyMessage }: LegalPageShellProps) {
    const t = useTranslations('legal.pageShell');
    const locale = useLocale();

    const tag = `LANZATE — ${title.toUpperCase()}`;
    const eyebrow = `01 / ${title}`;

    if (!content?.content) {
        return (
            <div className="flex h-full w-full flex-col self-stretch">
                <MotionScope>
                <BlueprintFrame tag={tag} rev="REV. A" fillHeight>
                    <SectionShell id="legal" eyebrow={eyebrow} last fillHeight>
                        <Reveal className="flex flex-1 items-center justify-center">
                            <Item
                                className="flex flex-col gap-2 rounded-none border-dashed opacity-50 transition-all hover:opacity-100"
                                variant="default"
                                layout="vertical"
                                icon={<FileText className="h-4 w-4" />}
                                label={t('emptyTitle')}
                                description={emptyMessage ?? t('emptyMessage')}
                                iconVariant="primary"
                                size="lg"
                            />
                        </Reveal>
                    </SectionShell>
                </BlueprintFrame>
                </MotionScope>
            </div>
        );
    }

    const headings = parseHeadings(content.content);

    return (
        <div className="flex h-full w-full flex-col self-stretch">
            <MotionScope>
            <BlueprintFrame tag={tag} rev="REV. A" fillHeight>
                <SectionShell id="legal" eyebrow={eyebrow} last fillHeight>
                    <Reveal className="max-w-3xl">
                        <div className="flex items-center gap-2 text-primary">
                            <FileText className="h-5 w-5 shrink-0" />
                            <Title size="display">{title}</Title>
                        </div>
                        <Text size="eyebrow" className="mt-3">
                            {t('versionLabel')} <span className="text-foreground">{content.version}</span>
                            {content.publishedAt && (
                                <>
                                    {' '}
                                    · {t('publishedAtLabel')}{' '}
                                    <span className="text-foreground">
                                        {new Date(content.publishedAt).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' })}
                                    </span>
                                </>
                            )}
                        </Text>
                    </Reveal>

                    {headings.length > 0 ? (
                        /* Two-column layout: sticky TOC + content, stretched to fill remaining height */
                        <div className="mt-10 grid flex-1 grid-cols-1 items-stretch gap-10 lg:grid-cols-[220px_1fr]">
                            {/* Sticky TOC */}
                            <Reveal delay={0.1} className="hidden lg:block">
                                <nav aria-label={t('tocAriaLabel')} className="sticky top-24 self-start border-l border-border pl-4">
                                    <Text size="eyebrow" tone="primary" className="mb-3">
                                        {t('tocTitle')}
                                    </Text>
                                    <ul className="space-y-1">
                                        {headings.map((h) => (
                                            <li key={h.slug}>
                                                <a
                                                    href={`#${h.slug}`}
                                                    className={`block text-xs leading-snug text-muted-foreground transition-colors hover:text-primary ${h.level === 3 ? 'border-l border-border pl-3' : ''}`}
                                                >
                                                    {h.text}
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                </nav>
                            </Reveal>

                            {/* Markdown content */}
                            <Reveal delay={0.15} className="min-w-0 border border-border bg-card p-6 md:p-10">
                                <MarkdownRenderer content={content.content} />
                            </Reveal>
                        </div>
                    ) : (
                        /* No headings — single column, stretched to fill remaining height */
                        <Reveal delay={0.1} className="mt-10 min-w-0 flex-1 border border-border bg-card p-6 md:p-10">
                            <MarkdownRenderer content={content.content} />
                        </Reveal>
                    )}
                </SectionShell>
            </BlueprintFrame>
            </MotionScope>
        </div>
    );
}

export { LegalPageShell };
