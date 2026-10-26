'use client';

import { ChevronDown, Eye, FileText } from 'lucide-react';
import { useRef } from 'react';

import { Button } from '@/features/global/components/button/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { useMarkdownOutline } from '@/features/global/hooks/use-markdown-outline';
import type { MarkdownEditorProps } from '@/features/global/types/markdown-editor.types';
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';
import { Textarea } from '@/features/shadcn/components/ui/textarea';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Markdown text box with a section index on the side, a character/hint footer and a preview
 * dialog. The screen keeps what is its own: the publish action, the header and the guide.
 */
function MarkdownEditor({
    value,
    onChange,
    labels,
    placeholder,
    disabled,
    textareaId,
    textareaTestId,
    className,
    editorClassName,
    footerStart,
    actions,
    children,
}: MarkdownEditorProps) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const { headings, sections, openSection, toggleSection, jumpToHeading } = useMarkdownOutline(value, textareaRef);

    return (
        <div className={cn('flex flex-col gap-4', className)}>
            {/* Editor + section navigator */}
            <div className={cn('flex flex-col sm:flex-row min-h-64 border border-input rounded-md overflow-hidden bg-background', editorClassName)}>
                {/* Section navigator — only when content has headings. Strip above the text on phones, side column from `sm` up */}
                {headings.length > 0 && (
                    <div className="w-full max-h-28 sm:max-h-none sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-r border-input flex flex-col bg-muted/20">
                        <div className="px-3 py-2 border-b border-input/60 shrink-0">
                            <Typography as="p" variant="eyebrow-sm" weight="semibold" className="tracking-widest">
                                {labels.sections}
                            </Typography>
                        </div>
                        <div className="overflow-y-auto flex-1 p-1.5 flex flex-col gap-0.5">
                            {sections.map(({ h2, children: subsections }) => (
                                <div key={h2.slug}>
                                    {/* h2 — always clickable; chevron indicates expandable subtopics */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            jumpToHeading(h2.line);
                                            if (subsections.length > 0) toggleSection(h2.slug);
                                        }}
                                        className={cn(
                                            'flex items-center justify-between gap-1 w-full text-left text-xs leading-snug px-2 py-1 rounded hover:bg-accent hover:text-accent-foreground transition-colors',
                                            openSection === h2.slug
                                                ? 'text-foreground bg-accent/50'
                                                : 'text-muted-foreground',
                                        )}
                                        title={h2.text}
                                    >
                                        <span className="truncate">{h2.text}</span>
                                        {subsections.length > 0 && (
                                            <ChevronDown
                                                className={cn(
                                                    'h-3 w-3 shrink-0 transition-transform duration-200',
                                                    openSection === h2.slug && 'rotate-180',
                                                )}
                                            />
                                        )}
                                    </button>

                                    {/* h3 children — visible only when section is open */}
                                    {subsections.length > 0 && openSection === h2.slug && (
                                        <div className="mt-0.5 ml-2 border-l border-border pl-1.5 flex flex-col gap-0.5">
                                            {subsections.map((h3) => (
                                                <button
                                                    key={h3.slug}
                                                    type="button"
                                                    onClick={() => jumpToHeading(h3.line)}
                                                    className="text-left text-xs leading-snug px-2 py-0.5 rounded hover:bg-accent hover:text-accent-foreground text-muted-foreground/70 transition-colors w-full truncate"
                                                    title={h3.text}
                                                >
                                                    {h3.text}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Textarea — fills remaining width and full container height */}
                <Textarea
                    ref={textareaRef}
                    id={textareaId}
                    data-testid={textareaTestId}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder={placeholder}
                    className="flex-1 h-full min-h-0 field-sizing-fixed resize-none rounded-none border-0 bg-transparent px-3 py-2 font-mono text-sm shadow-xs focus-visible:ring-0 dark:bg-transparent"
                    disabled={disabled}
                />
            </div>

            {/* Footer: screen-specific start content + preview + screen actions */}
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">{footerStart}</div>

                <div className="flex items-center gap-2">
                    {/* Preview dialog */}
                    <Dialog responsive="drawer-mobile">
                        <DialogTrigger asChild>
                            <Button variant="outline" size="sm" disabled={!value.trim()}>
                                <Eye className="h-3.5 w-3.5" />
                                {labels.previewButton}
                            </Button>
                        </DialogTrigger>
                        <DialogContent size="full" className="max-h-[90vh] flex flex-col">
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 text-base">
                                    <FileText className="h-4 w-4 text-primary" />
                                    {labels.previewDialogTitle}
                                </DialogTitle>
                            </DialogHeader>

                            {/* Simulated public page layout — scrollable body */}
                            <div className="overflow-y-auto flex-1 min-h-0">
                                {headings.length > 0 ? (
                                    <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[220px_minmax(0,1fr)] gap-4 sm:gap-10 items-start">
                                        <nav className="sm:sticky sm:top-0 self-start bg-background pt-1 pb-2 sm:pb-6 z-10">
                                            <Typography as="p" variant="eyebrow" weight="semibold" className="text-xs tracking-widest mb-3">
                                                {labels.previewContents}
                                            </Typography>
                                            <ul className="space-y-1.5">
                                                {headings.map((h) => (
                                                    <li key={h.slug}>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                document
                                                                    .getElementById(`preview-${h.slug}`)
                                                                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                                                            }
                                                            className={`block w-full text-left text-xs leading-snug transition-colors hover:text-primary text-muted-foreground ${h.level === 3 ? 'pl-3 border-l border-border' : ''}`}
                                                        >
                                                            {h.text}
                                                        </button>
                                                    </li>
                                                ))}
                                            </ul>
                                        </nav>
                                        <div className="min-w-0 py-1 wrap-anywhere">
                                            <MarkdownRenderer content={value} idPrefix="preview-" />
                                        </div>
                                    </div>
                                ) : (
                                    <MarkdownRenderer content={value} />
                                )}
                            </div>
                        </DialogContent>
                    </Dialog>

                    {actions}
                </div>
            </div>

            {children}
        </div>
    );
}

export { MarkdownEditor };
