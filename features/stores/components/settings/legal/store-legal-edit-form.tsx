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
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';
import { parseHeadings } from '@/features/legal/utils/parse-headings';
import { Textarea } from '@/features/shadcn/components/ui/textarea';
import { cn } from '@/features/shadcn/utils/cn';
import { updateStoreLegalContentAction } from '@/features/stores/actions/update-store-legal-content.action';
import type { StoreLegalEditFormProps } from '@/features/stores/types/store-legal-content.types';

function StoreLegalEditForm({ storeId, initialContent }: StoreLegalEditFormProps) {
    const t = useTranslations('store.settings.legal');
    const [content, setContent] = useState<string>(initialContent ?? '');
    const [isPending, startTransition] = useTransition();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [openSection, setOpenSection] = useState<string | null>(null);
    const [showGuide, setShowGuide] = useState(false);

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

    function handlePublish() {
        startTransition(async () => {
            const result = await updateStoreLegalContentAction(storeId, content);
            if (result?.hasError) {
                toast.error(t('errorToast'));
                return;
            }
            toast.success(t('successToast'));
        });
    }

    // Scrolls the textarea to the line that contains the given heading.
    function jumpToHeading(headingText: string, level: 2 | 3) {
        const prefix = level === 2 ? '## ' : '### ';
        const lines = content.split('\n');
        const lineIndex = lines.findIndex((line) => line.startsWith(prefix + headingText));
        if (lineIndex === -1 || !textareaRef.current) return;

        const textarea = textareaRef.current;
        const charIndex = lines.slice(0, lineIndex).reduce((acc, line) => acc + line.length + 1, 0);

        const saved = textarea.value;
        textarea.value = saved.slice(0, charIndex);
        const targetScrollTop = textarea.scrollHeight;
        textarea.value = saved;

        textarea.focus();
        textarea.setSelectionRange(charIndex, charIndex + lines[lineIndex].length);
        textarea.scrollTop = Math.max(0, targetScrollTop - 48);
    }

    return (
        <div className="flex flex-col gap-4 flex-1 min-h-0">
            {/* Editor + section navigator */}
            <div className="flex flex-1 min-h-64 border border-input rounded-md overflow-hidden bg-background">
                {/* Section navigator — only when content has headings */}
                {headings.length > 0 && (
                    <div className="w-52 shrink-0 border-r border-input flex flex-col bg-muted/20">
                        <div className="px-3 py-2 border-b border-input/60 shrink-0">
                            <Typography as="p" variant="eyebrow-sm" weight="semibold" className="tracking-widest">
                                {t('sections')}
                            </Typography>
                        </div>
                        <div className="overflow-y-auto flex-1 p-1.5 flex flex-col gap-0.5">
                            {sections.map(({ h2, children }) => (
                                <div key={h2.slug}>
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
                <Textarea
                    ref={textareaRef}
                    id="store-legal-content"
                    data-testid="legal-content-textarea"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={t('textareaPlaceholder')}
                    className="flex-1 h-full min-h-0 field-sizing-fixed resize-none rounded-none border-0 bg-transparent px-3 py-2 font-mono text-sm shadow-xs focus-visible:ring-0 dark:bg-transparent"
                    disabled={isPending}
                />
            </div>

            {/* Footer: char count + action buttons */}
            <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{t('charCount', { count: content.length })}</span>
                    <button
                        type="button"
                        onClick={() => setShowGuide((v) => !v)}
                        className={cn(
                            'flex items-center gap-1 text-xs rounded border px-1.5 py-0.5 transition-colors',
                            showGuide
                                ? 'border-primary/40 bg-primary/10 text-primary'
                                : 'border-border text-muted-foreground hover:border-primary/40 hover:text-primary',
                        )}
                    >
                        {t('markdownToggle')}
                        <ChevronDown className={cn('h-3 w-3 transition-transform duration-200', showGuide && 'rotate-180')} />
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    {/* Preview dialog */}
                    <Dialog responsive="drawer-mobile">
                        <DialogTrigger asChild>
                            <Button variant="outline" size="sm" disabled={!content.trim()}>
                                <Eye className="h-3.5 w-3.5" />
                                {t('preview')}
                            </Button>
                        </DialogTrigger>
                        <DialogContent size="full" className="max-h-[90vh] flex flex-col">
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 text-base">
                                    <FileText className="h-4 w-4 text-primary" />
                                    {t('previewDialogTitle')}
                                </DialogTitle>
                            </DialogHeader>

                            {/* Scrollable preview body */}
                            <div className="overflow-y-auto flex-1 min-h-0">
                                {headings.length > 0 ? (
                                    <div className="grid grid-cols-[220px_1fr] gap-10 items-start">
                                        <nav className="sticky top-0 self-start bg-background pt-1 pb-6 z-10">
                                            <Typography as="p" variant="eyebrow" weight="semibold" className="text-xs tracking-widest mb-3">
                                                {t('previewContents')}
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
                        {isPending ? t('publishing') : t('publish')}
                    </Button>
                </div>
            </div>
            {showGuide && (
                <div className="border border-border/60 rounded-md p-3 flex flex-col gap-1.5 bg-muted/20">
                    <p className="text-xs font-semibold text-foreground">{t('guideTitle')}</p>
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        <span><code className="text-primary font-mono">##</code> {t('guideH2')}</span>
                        <span><code className="text-primary font-mono">###</code> {t('guideH3')}</span>
                        <span><code className="text-primary font-mono">**texto**</code> → <strong className="text-foreground">{t('guideBold')}</strong></span>
                        <span><code className="text-primary font-mono">*texto*</code> → <em>{t('guideItalic')}</em></span>
                        <span><code className="text-primary font-mono">- item</code> → {t('guideList')}</span>
                        <span><code className="text-primary font-mono">---</code> → {t('guideHr')}</span>
                        <span><code className="text-primary font-mono">[texto](url)</code> → {t('guideLink')}</span>
                        <span><code className="text-primary font-mono">{'| Col | Col |'}</code> → {t('guideTable')}</span>
                        <span className="text-muted-foreground/60 pl-2">+ <code className="font-mono">{'|---|---|'}</code> {t('guideTableNote')}</span>
                    </div>
                </div>
            )}
        </div>
    );
}

export { StoreLegalEditForm };
