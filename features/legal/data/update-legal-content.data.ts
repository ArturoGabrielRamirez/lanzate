/**
 * Update Legal Content Data Function
 *
 * Pure database operation to upsert a legal document. Creates the record on
 * first publish and updates it on subsequent publishes.
 *
 * @param docType - The type of legal document (TERMS, PRIVACY, COOKIES)
 * @param content - The new content text
 * @param version - The new version number
 * @param publishedAt - The publish timestamp
 * @returns The upserted LegalContent record
 */
import { prisma } from '@/lib/prisma';

import type { LegalDocType } from '@prisma/client';


export async function updateLegalContentData(
    docType: LegalDocType,
    content: string,
    version: number,
    publishedAt: Date,
) {
    const record = await prisma.legalContent.upsert({
        where: { docType },
        create: {
            docType,
            content,
            version,
            publishedAt,
        },
        update: {
            content,
            version,
            publishedAt,
        },
    });

    return record;
}
