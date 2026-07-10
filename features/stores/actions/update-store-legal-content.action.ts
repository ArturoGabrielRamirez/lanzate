'use server';

/**
 * Update Store Legal Content Server Action
 *
 * Publishes new sales terms for a store. Validates the input, verifies store
 * ownership, increments the version, and upserts the record with publishedAt
 * set to the current time.
 *
 * Flow:
 * 1. Validate input with yup schema
 * 2. Authenticate user via requireAuth
 * 3. Verify store ownership
 * 4. Fetch the existing record to compute the next version number
 * 5. Upsert with new content, incremented version, and publishedAt = now
 * 6. Revalidate the legal settings page path
 * 7. Return success with the updated record
 *
 * @param storeId - The store's unique identifier
 * @param content - The markdown content for the sales terms
 * @returns ServerResponse with the updated StoreLegalContent record
 */
import { revalidatePath } from 'next/cache';

import { StoreLegalDocType } from '@prisma/client';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    STORE_ERROR_MESSAGES,
    STORE_LEGAL_CONTENT_SUCCESS_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { getStoreLegalContentData } from '@/features/stores/data/get-store-legal-content.data';
import { upsertStoreLegalContentData } from '@/features/stores/data/upsert-store-legal-content.data';
import { updateStoreLegalContentSchema } from '@/features/stores/schemas/store-legal-content.schema';
import type { StoreLegalContent } from '@/features/stores/types/store-legal-content.types';

export async function updateStoreLegalContentAction(storeId: string, content: string) {
    return actionWrapper<StoreLegalContent>(async () => {
        const validatedInput = await updateStoreLegalContentSchema.validate(
            { storeId, content },
            { abortEarly: true, stripUnknown: true },
        );

        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(validatedInput.storeId, dbUser.id);
        if (!ownedStore) {
            throw new Error(STORE_ERROR_MESSAGES.NOT_FOUND);
        }

        // Fetch the existing published record to determine the next version number.
        // nextVersion = existing.version + 1, or 1 if this is the first publish.
        const existing = await getStoreLegalContentData(
            validatedInput.storeId,
            StoreLegalDocType.SALES_TERMS,
        );
        const nextVersion = (existing?.version ?? 0) + 1;

        const updated = await upsertStoreLegalContentData({
            storeId: validatedInput.storeId,
            docType: StoreLegalDocType.SALES_TERMS,
            content: validatedInput.content,
            version: nextVersion,
            publishedAt: new Date(),
        });

        // Revalidate the legal settings page and the store dashboard
        revalidatePath('/[locale]/stores');
        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(STORE_LEGAL_CONTENT_SUCCESS_MESSAGES.PUBLISHED, updated);
    });
}
