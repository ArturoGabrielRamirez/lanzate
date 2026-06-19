'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Button } from '@/features/global/components/button/button';
import { publishLegalContentAction } from '@/features/legal/actions/publish-legal-content.action';
import type { LegalDocType, LegalEditFormProps } from '@/features/legal/types/legal-content.types';

/**
 * LegalEditForm — client form for publishing legal document content.
 *
 * Allows Lanzate agents to select which legal document (TERMS, PRIVACY, COOKIES)
 * to edit and publish new content. Wired to `publishLegalContentAction` via
 * `useTransition` and shows feedback via sonner toasts.
 *
 * This is a Client Component because it uses useState and form submission.
 * The parent page shell is a Server Component.
 */
function LegalEditForm({ initialDocType, initialContents }: LegalEditFormProps) {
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

            if (result?.error) {
                toast.error(result.error);
                return;
            }

            toast.success('Documento publicado exitosamente.');
        });
    }

    const docTypeLabels: Record<LegalDocType, string> = {
        TERMS: 'Términos y Condiciones',
        PRIVACY: 'Política de Privacidad',
        COOKIES: 'Política de Cookies',
    };

    return (
        <div className="flex flex-col gap-4">
            {/* Document type selector */}
            <div className="flex flex-col gap-2">
                <label htmlFor="doc-type-select" className="text-sm font-medium text-foreground">
                    Documento legal
                </label>
                <select
                    id="doc-type-select"
                    value={docType}
                    onChange={(e) => handleDocTypeChange(e.target.value as LegalDocType)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={isPending}
                >
                    {(Object.keys(docTypeLabels) as LegalDocType[]).map((type) => (
                        <option key={type} value={type}>
                            {docTypeLabels[type]}
                        </option>
                    ))}
                </select>
            </div>

            {/* Content textarea */}
            <div className="flex flex-col gap-2">
                <label htmlFor="doc-content" className="text-sm font-medium text-foreground">
                    Contenido del documento
                </label>
                <textarea
                    id="doc-content"
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Ingresá el contenido completo del documento legal..."
                    rows={20}
                    className="flex min-h-[240px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-y font-mono"
                    disabled={isPending}
                />
                <p className="text-xs text-muted-foreground">
                    {content.length.toLocaleString()} caracteres
                </p>
            </div>

            {/* Publish button */}
            <Button
                onClick={handlePublish}
                disabled={isPending || !content.trim()}
                isLoading={isPending}
                className="w-full"
            >
                {isPending ? 'Publicando...' : `Publicar ${docTypeLabels[docType]}`}
            </Button>
        </div>
    );
}

export { LegalEditForm };
