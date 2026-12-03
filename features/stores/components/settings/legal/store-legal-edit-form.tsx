'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { MarkdownEditor } from '@/features/global/components/markdown-editor/markdown-editor';
import { Text } from '@/features/global/components/typography/text/text';
import { cn } from '@/features/shadcn/utils/cn';
import { updateStoreLegalContentAction } from '@/features/stores/actions/update-store-legal-content.action';
import type { StoreLegalEditFormProps } from '@/features/stores/types/store-legal-content.types';

function StoreLegalEditForm({ storeId, initialContent }: StoreLegalEditFormProps) {
    const t = useTranslations('store.settings.legal');
    const [content, setContent] = useState<string>(initialContent ?? '');
    const [isPending, startTransition] = useTransition();
    const [showGuide, setShowGuide] = useState(false);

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

    return (
        <MarkdownEditor
            value={content}
            onChange={setContent}
            disabled={isPending}
            textareaId="store-legal-content"
            textareaTestId="legal-content-textarea"
            placeholder={t('textareaPlaceholder')}
            className="flex-1 min-h-0"
            editorClassName="flex-1"
            labels={{
                sections: t('sections'),
                previewButton: t('preview'),
                previewDialogTitle: t('previewDialogTitle'),
                previewDialogDescription: t('previewDialogDescription'),
                previewContents: t('previewContents'),
            }}
            footerStart={
                <>
                    <span className="text-xs text-muted-foreground">{t('charCount', { count: content.length })}</span>
                    <Button
                        variant={showGuide ? 'secondary' : 'outline'}
                        size="xs"
                        onClick={() => setShowGuide((v) => !v)}
                        aria-expanded={showGuide}
                    >
                        {t('markdownToggle')}
                        <ChevronDown className={cn('h-3 w-3 transition-transform duration-200', showGuide && 'rotate-180')} />
                    </Button>
                </>
            }
            actions={
                <Button
                    onClick={handlePublish}
                    disabled={isPending || !content.trim()}
                    isLoading={isPending}
                    size="sm"
                >
                    {isPending ? t('publishing') : t('publish')}
                </Button>
            }
        >
            {showGuide && (
                <BaseSurface variant="muted" rounded="control" padding="sm" className="flex flex-col gap-1.5">
                    <Text size="caption" tone="foreground" weight="semibold">{t('guideTitle')}</Text>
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
                </BaseSurface>
            )}
        </MarkdownEditor>
    );
}

export { StoreLegalEditForm };
