/**
 * Legal Content Types
 *
 * TypeScript types for the legal content feature. Re-exports Prisma types
 * and adds input/props types for the legal content forms and pages.
 */

import type { LegalContent, LegalDocType } from '@prisma/client';

// Re-export Prisma types for use across the feature
export type { LegalContent, LegalDocType };

/** Input type for publishing legal content via the admin edit form. */
export interface PublishLegalContentInput {
    docType: LegalDocType;
    content: string;
}

/** Props for the LegalEditForm client component. */
export interface LegalEditFormProps {
    initialDocType: LegalDocType;
    initialContents: Record<LegalDocType, string>;
}

/** Props for the AcceptTermsButton client component. */
export interface AcceptTermsButtonProps {
    /** No props needed — the action reads the current user from session. */
}

export interface LegalPageShellProps {
    title: string;
    content: LegalContent | null;
    emptyMessage?: string;
}

export interface MarkdownRendererProps {
    content: string;
    idPrefix?: string;
}
