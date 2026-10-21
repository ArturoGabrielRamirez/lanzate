'use client';

/**
 * Legal Content Dialog
 *
 * Trigger + dialog that shows a store's published legal document (e.g. sales
 * terms) as rendered markdown. Used by the storefront footer — the content
 * itself is fetched server side and passed in as a plain string.
 */

import { FileText } from 'lucide-react';

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { MarkdownRenderer } from '@/features/legal/components/markdown-renderer';

interface LegalContentDialogProps {
    triggerLabel: string;
    content: string;
}

export function LegalContentDialog({ triggerLabel, content }: LegalContentDialogProps) {
    return (
        <Dialog responsive="drawer-mobile">
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="text-sm underline underline-offset-4 transition-opacity hover:opacity-80"
                    style={{ color: 'color-mix(in srgb, var(--sf-text) 60%, transparent)' }}
                >
                    {triggerLabel}
                </button>
            </DialogTrigger>
            <DialogContent size="full" className="flex max-h-[85vh] flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-base">
                        <FileText className="h-4 w-4" />
                        {triggerLabel}
                    </DialogTitle>
                </DialogHeader>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <MarkdownRenderer content={content} />
                </div>
            </DialogContent>
        </Dialog>
    );
}
