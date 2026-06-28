/**
 * Get Legal Content Service
 *
 * Business logic layer for fetching a legal document. Delegates the
 * database query to the data layer.
 *
 * @param docType - The type of legal document to fetch
 * @returns The LegalContent record or null if not yet published
 */
import type { LegalDocType } from '@prisma/client';

import { getLegalContentData } from '@/features/legal/data/get-legal-content.data';

export async function getLegalContentService(docType: LegalDocType) {
    return getLegalContentData(docType);
}
