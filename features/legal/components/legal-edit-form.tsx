'use client';

import { ChevronDown, Eye, FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { publishLegalContentAction } from '@/features/legal/actions/publish-legal-content.action';
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';
import type { LegalDocType, LegalEditFormProps } from '@/features/legal/types/legal-content.types';
import { parseHeadings } from '@/features/legal/utils/parse-headings';
import { cn } from '@/features/shadcn/utils/cn';

function LegalEditForm({ initialDocType, initialContents }: LegalEditFormProps) {
    const tNav = useTranslations('nav');
    const tLegal = useTranslations('store.settings.legal');
    const tForm = useTranslations('legal.editForm');

    const DOC_TYPE_LABELS: Record<LegalDocType, string> = {
        TERMS: tNav('terms'),
        PRIVACY: tNav('privacy'),
        COOKIES: tNav('cookies'),
    };

    const [docType, setDocType] = useState<LegalDocType>(initialDocType);
    const [content, setContent] = useState<string>(initialContents[initialDocType] ?? '');
    const [isPending, startTransition] = useTransition();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [openSection, setOpenSection] = useState<string | null>(null);

    const headings = parseHeadings(content);

    // Group h3 subtitles under their parent h2 section
    const sections = headings.reduce<{ h2: (typeof headings)[0]; children: (typeof headings)[0][] }[]>(
        (acc, h) => {
            if (h.level === 2) {
                acc.push({ h2: h, children: [] });
            } else if (h.level === 3 && acc.length > 0) {
                acc[acc.length - 1].children.push(h);
            }
            return acc;
        },
        [],
    );

    function handleDocTypeChange(newDocType: LegalDocType) {
        setDocType(newDocType);
        setContent(initialContents[newDocType] ?? '');
    }

    function handlePublish() {
        startTransition(async () => {
            const result = await publishLegalContentAction({ docType, content });
            if (result?.hasError) {
                toast.error(result.message);
                return;
            }
            toast.success(tForm('successToast'));
        });
    }

    // Scrolls the textarea to the line that contains the given heading.
    // Uses the scrollHeight trick: temporarily set the DOM value to the content
    // up to the target char so the browser computes the exact pixel offset,
    // accounting for word-wrap. Restored synchronously before any repaint.
    function jumpToHeading(headingText: string, level: 2 | 3) {
        const prefix = level === 2 ? '## ' : '### ';
        const lines = content.split('\n');
        const lineIndex = lines.findIndex((line) => line.startsWith(prefix + headingText));
        if (lineIndex === -1 || !textareaRef.current) return;

        const textarea = textareaRef.current;
        const charIndex = lines.slice(0, lineIndex).reduce((acc, line) => acc + line.length + 1, 0);

        // Measure exact pixel position by truncating the DOM value temporarily.
        // The browser computes the correct scrollHeight for the truncated content,
        // which equals the y-offset of the target line in the full document.
        const saved = textarea.value;
        textarea.value = saved.slice(0, charIndex);
        const targetScrollTop = textarea.scrollHeight;
        textarea.value = saved;

        textarea.focus();
        textarea.setSelectionRange(charIndex, charIndex + lines[lineIndex].length);
        // Small negative offset so the heading isn't flush at the top edge
        textarea.scrollTop = Math.max(0, targetScrollTop - 48);
    }

    return (
        <div className="flex flex-col gap-4">
            {/* Document type selector */}
            <div className="flex flex-col gap-2">
                <label htmlFor="doc-type-select" className="text-sm font-medium text-foreground">
                    {tForm('docTypeLabel')}
                </label>
                <select
                    id="doc-type-select"
                    value={docType}
                    onChange={(e) => handleDocTypeChange(e.target.value as LegalDocType)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isPending}
                >
                    {(Object.keys(DOC_TYPE_LABELS) as LegalDocType[]).map((type) => (
                        <option key={type} value={type}>
                            {DOC_TYPE_LABELS[type]}
                        </option>
                    ))}
                </select>
            </div>

            {/* Editor + section navigator — height fixed to viewport so the page no tiene scroll */}
            <div className="flex h-[calc(100vh-24rem)] min-h-64 border border-input rounded-md overflow-hidden bg-background">
                {/* Section navigator — only when content has headings */}
                {headings.length > 0 && (
                    <div className="w-52 shrink-0 border-r border-input flex flex-col bg-muted/20">
                        <div className="px-3 py-2 border-b border-input/60 shrink-0">
                            <Typography as="p" variant="eyebrow-sm" weight="semibold" className="tracking-widest">
                                {tForm('sectionsNavHeading')}
                            </Typography>
                        </div>
                        <div className="overflow-y-auto flex-1 p-1.5 flex flex-col gap-0.5">
                            {sections.map(({ h2, children }) => (
                                <div key={h2.slug}>
                                    {/* h2 — always clickable; chevron indicates expandable subtopics */}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            jumpToHeading(h2.text, 2);
                                            if (children.length > 0) {
                                                setOpenSection((prev) => (prev === h2.slug ? null : h2.slug));
                                            }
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
                                        {children.length > 0 && (
                                            <ChevronDown
                                                className={cn(
                                                    'h-3 w-3 shrink-0 transition-transform duration-200',
                                                    openSection === h2.slug && 'rotate-180',
                                                )}
                                            />
                                        )}
                                    </button>

                                    {/* h3 children — visible only when section is open */}
                                    {children.length > 0 && openSection === h2.slug && (
                                        <div className="mt-0.5 ml-2 border-l border-border pl-1.5 flex flex-col gap-0.5">
                                            {children.map((h3) => (
                                                <button
                                                    key={h3.slug}
                                                    type="button"
                                                    onClick={() => jumpToHeading(h3.text, 3)}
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
                <textarea
                    ref={textareaRef}
                    id="doc-content"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={`# ${DOC_TYPE_LABELS[docType]}\n\n## Sección 1\n\nContenido...`}
                    className="flex-1 h-full bg-transparent px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                    disabled={isPending}
                />
            </div>

            {/* Footer: char count + action buttons */}
            <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                    {tForm('charCount', { count: content.length.toLocaleString() })} · {tForm('markdownSupported')}
                </p>

                <div className="flex items-center gap-2">
                    {/* Preview dialog */}
                    <Dialog responsive="drawer-mobile">
                        <DialogTrigger asChild>
                            <Button variant="outline" size="sm" disabled={!content.trim()}>
                                <Eye className="h-3.5 w-3.5" />
                                {tForm('previewButton')}
                            </Button>
                        </DialogTrigger>
                        <DialogContent size="full" className="max-h-[90vh] flex flex-col">
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 text-base">
                                    <FileText className="h-4 w-4 text-primary" />
                                    {tForm('previewDialogTitle', { docType: DOC_TYPE_LABELS[docType] })}
                                </DialogTitle>
                            </DialogHeader>

                            {/* Simulated public page layout — scrollable body */}
                            <div className="overflow-y-auto flex-1 min-h-0">
                                {headings.length > 0 ? (
                                    <div className="grid grid-cols-[220px_1fr] gap-10 items-start">
                                        <nav className="sticky top-0 self-start bg-background pt-1 pb-6 z-10">
                                            <Typography as="p" variant="eyebrow" weight="semibold" className="text-xs tracking-widest mb-3">
                                                {tForm('previewTocHeading')}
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
                                        <div className="min-w-0 py-1">
                                            <MarkdownRenderer content={content} idPrefix="preview-" />
                                        </div>
                                    </div>
                                ) : (
                                    <MarkdownRenderer content={content} />
                                )}
                            </div>
                        </DialogContent>
                    </Dialog>

                    {/* Publish button */}
                    <Button
                        onClick={handlePublish}
                        disabled={isPending || !content.trim()}
                        isLoading={isPending}
                        size="sm"
                    >
                        {isPending ? tLegal('publishing') : tLegal('publish')}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export { LegalEditForm };
