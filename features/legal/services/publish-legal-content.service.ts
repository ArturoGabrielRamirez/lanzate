/**
 * Publish Legal Content Service
 *
 * Business logic for publishing a legal document. Fetches the current
 * version, increments it, and delegates the upsert to the data layer.
 *
 * @param docType - The type of legal document to publish
 * @param content - The new content text
 * @returns The updated LegalContent record
 */

import { getLegalContentData } from '@/features/legal/data/get-legal-content.data';
import { updateLegalContentData } from '@/features/legal/data/update-legal-content.data';

import type { LegalDocType } from '@prisma/client';

export async function publishLegalContentService(docType: LegalDocType, content: string) {
    const existing = await getLegalContentData(docType);
    const newVersion = (existing?.version ?? 0) + 1;
    const publishedAt = new Date();

    return updateLegalContentData(docType, content, newVersion, publishedAt);
}
