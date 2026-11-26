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
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button';
import { StorefrontMarkdown } from '@/features/storefront/components/ui/storefront-markdown';

interface LegalContentDialogProps {
    triggerLabel: string;
    content: string;
}

export function LegalContentDialog({ triggerLabel, content }: LegalContentDialogProps) {
    return (
        <Dialog responsive="drawer-mobile">
            <DialogTrigger asChild>
                <StorefrontButton type="button" variant="link">
                    {triggerLabel}
                </StorefrontButton>
            </DialogTrigger>
            <DialogContent size="full" className="flex max-h-[85vh] flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-base">
                        <FileText className="h-4 w-4" />
                        {triggerLabel}
                    </DialogTitle>
                </DialogHeader>
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <StorefrontMarkdown content={content} />
                </div>
            </DialogContent>
        </Dialog>
    );
}
