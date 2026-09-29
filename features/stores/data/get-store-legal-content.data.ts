/**
 * Get Store Legal Content Data Function
 *
 * Pure database operation to fetch the published legal content for a given store
 * and document type. Returns null if no published record exists.
 *
 * @param storeId - The store's unique identifier
 * @param docType - The type of legal document (e.g. SALES_TERMS)
 * @returns The StoreLegalContent record or null if not yet published
 */
import { type StoreLegalDocType } from '@prisma/client';

import { prisma } from '@/lib/prisma';

import type { StoreLegalContent } from '@prisma/client';

export async function getStoreLegalContentData(
    storeId: string,
    docType: StoreLegalDocType,
): Promise<StoreLegalContent | null> {
    return prisma.storeLegalContent.findFirst({
        where: {
            storeId,
            docType,
            publishedAt: { not: null },
        },
    });
}
