/**
 * StoreLegalContent Types
 *
 * TypeScript types for the per-store legal content feature.
 * Re-exports Prisma types and adds serialized row, input, and component prop types.
 *
 * All component prop types related to T&C components go here — never inline.
 */

import { StoreLegalDocType } from '@prisma/client';

import type { StoreLegalContent } from '@prisma/client';

// Re-export Prisma types for use across the feature
export type { StoreLegalContent };
export { StoreLegalDocType };

// ── Input types ──────────────────────────────────────────────────────────────

/** Input type for fetching a store's legal content by type. */
export interface GetStoreLegalContentInput {
    storeId: string;
    docType: StoreLegalDocType;
}

/** Input type for upserting (create or update) a store's legal content record. */
export interface UpsertStoreLegalContentInput {
    storeId: string;
    docType: StoreLegalDocType;
    content: string;
    version: number;
    publishedAt: Date | null;
}

// ── Serialized client-safe row ───────────────────────────────────────────────

/**
 * Client-safe serialized shape for StoreLegalContent.
 *
 * Converts all DateTime fields to ISO string (or null) so the type is safe
 * to pass across the server/client boundary via Server Actions and props.
 */
export interface StoreLegalContentRow {
    id: string;
    storeId: string;
    docType: StoreLegalDocType;
    content: string;
    version: number;
    publishedAt: string | null;
    createdAt: string;
    updatedAt: string;
}

// ── Component prop types ─────────────────────────────────────────────────────

/** Props for the StoreLegalEditForm client component. */
export interface StoreLegalEditFormProps {
    /** The store's unique identifier — passed to the update action. */
    storeId: string;
    /** Existing published content (null when no T&C has been published yet). */
    initialContent: string | null;
}
