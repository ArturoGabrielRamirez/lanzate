'use server';

/**
 * Get Store Legal Content Server Action
 *
 * Fetches the published legal content for a given store and document type.
 * Returns null if no published record exists yet.
 *
 * This action does not require authentication — published T&C is public
 * information used by both the merchant admin editor and the buyer checkout page.
 *
 * Flow:
 * 1. Call getStoreLegalContentData to fetch the published record
 * 2. Return success with the record (or null if not yet published)
 *
 * @param storeId - The store's unique identifier
 * @param docType - The type of legal document (e.g. SALES_TERMS)
 * @returns ServerResponse with the StoreLegalContent record or null
 */
import { type StoreLegalDocType } from '@prisma/client';

import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_LEGAL_CONTENT_SUCCESS_MESSAGES } from '@/features/stores/constants/messages';
import { getStoreLegalContentData } from '@/features/stores/data/get-store-legal-content.data';
import type { StoreLegalContent } from '@/features/stores/types/store-legal-content.types';

export async function getStoreLegalContentAction(storeId: string, docType: StoreLegalDocType) {
    return actionWrapper<StoreLegalContent | null>(async () => {
        const content = await getStoreLegalContentData(storeId, docType);
        return formatSuccess(STORE_LEGAL_CONTENT_SUCCESS_MESSAGES.FETCHED, content);
    });
}
