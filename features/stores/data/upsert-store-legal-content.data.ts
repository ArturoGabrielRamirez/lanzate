/**
 * Upsert Store Legal Content Data Function
 *
 * Pure database operation to create or update a store's legal content record.
 * Creates the record on first publish; updates content, version, and publishedAt
 * on subsequent publishes for the same (storeId, docType) pair.
 *
 * @param input - Upsert input containing storeId, docType, content, version, publishedAt
 * @returns The upserted StoreLegalContent record
 */
import type { UpsertStoreLegalContentInput } from '@/features/stores/types/store-legal-content.types';
import { prisma } from '@/lib/prisma';

import type { StoreLegalContent } from '@prisma/client';


export async function upsertStoreLegalContentData(
    input: UpsertStoreLegalContentInput,
): Promise<StoreLegalContent> {
    return prisma.storeLegalContent.upsert({
        where: {
            storeId_docType: {
                storeId: input.storeId,
                docType: input.docType,
            },
        },
        create: {
            storeId: input.storeId,
            docType: input.docType,
            content: input.content,
            version: input.version,
            publishedAt: input.publishedAt,
        },
        update: {
            content: input.content,
            version: input.version,
            publishedAt: input.publishedAt,
        },
    });
}
