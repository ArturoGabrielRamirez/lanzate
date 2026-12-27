'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { SelectField } from '@/features/global/components/form/select-field';
import { MarkdownEditor } from '@/features/global/components/markdown-editor/markdown-editor';
import { Text } from '@/features/global/components/typography/text/text';
import { publishLegalContentAction } from '@/features/legal/actions/publish-legal-content.action';
import type { LegalDocType, LegalEditFormProps } from '@/features/legal/types/legal-content.types';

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

    return (
        <div className="flex flex-col gap-4">
            {/* Document type selector */}
            <SelectField
                label={tForm('docTypeLabel')}
                value={docType}
                onChange={(value) => handleDocTypeChange(value as LegalDocType)}
                options={(Object.keys(DOC_TYPE_LABELS) as LegalDocType[]).map((type) => ({
                    value: type,
                    label: DOC_TYPE_LABELS[type],
                }))}
                disabled={isPending}
            />

            {/* Editor height fixed to the viewport so the page has no scroll */}
            <MarkdownEditor
                value={content}
                onChange={setContent}
                disabled={isPending}
                textareaId="doc-content"
                placeholder={`# ${DOC_TYPE_LABELS[docType]}\n\n## Sección 1\n\nContenido...`}
                editorClassName="h-[calc(100vh-24rem)]"
                labels={{
                    sections: tForm('sectionsNavHeading'),
                    previewButton: tForm('previewButton'),
                    previewDialogTitle: tForm('previewDialogTitle', { docType: DOC_TYPE_LABELS[docType] }),
                    previewDialogDescription: tForm('previewDialogDescription'),
                    previewContents: tForm('previewTocHeading'),
                }}
                footerStart={
                    <Text size="caption">
                        {tForm('charCount', { count: content.length.toLocaleString() })} · {tForm('markdownSupported')}
                    </Text>
                }
                actions={
                    <Button
                        onClick={handlePublish}
                        disabled={isPending || !content.trim()}
                        isLoading={isPending}
                        size="sm"
                    >
                        {isPending ? tLegal('publishing') : tLegal('publish')}
                    </Button>
                }
            />
        </div>
    );
}

export { LegalEditForm };
