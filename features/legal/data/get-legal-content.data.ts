/**
 * Get Legal Content Data Function
 *
 * Pure database operation to fetch a single legal document by type.
 * Returns null if the document has not been published yet.
 *
 * @param docType - The type of legal document to fetch (TERMS, PRIVACY, COOKIES)
 * @returns The LegalContent record or null if not yet seeded
 */
import { prisma } from '@/lib/prisma';

import type { LegalDocType } from '@prisma/client';


export async function getLegalContentData(docType: LegalDocType) {
    const record = await prisma.legalContent.findUnique({
        where: { docType },
    });

    return record;
}
