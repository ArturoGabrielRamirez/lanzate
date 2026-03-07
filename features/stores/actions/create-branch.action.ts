'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES, STORE_SUCCESS_MESSAGES, STORES_REVALIDATE_DASHBOARD_PATH } from '@/features/stores/constants';
import { createBranchSchema, CreateBranchInput } from '@/features/stores/schemas/schemaFactory';
import { createBranchService } from '@/features/stores/services';
import type { Branch, OpeningHours } from '@/features/stores/types/branch';

/**
 * Create Branch Server Action
 *
 * Handles branch creation for a specific store.
 *
 * @param data - JSON data containing branch fields and storeId
 * @returns ServerResponse with created branch or error
 */
export async function createBranchAction(data: Record<string, unknown>) {
    return await actionWrapper<Branch>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        // Validation messages
        const t = (key: string) => key;

        // Use current branch schema, but we need to ensure storeId is present
        // The schema in factory doesn't include storeId because it's usually 
        // passed from the context/URL. For the action, we'll validate it.
        const validatedData = (await createBranchSchema(t).validate(data, {
            abortEarly: false,
            stripUnknown: true,
        })) as CreateBranchInput;

        if (!data.storeId || typeof data.storeId !== 'string') {
            throw new Error('errors.store.idRequired');
        }

        const branch = await createBranchService({
            ...validatedData,
            openingHours: validatedData.openingHours as OpeningHours | undefined,
            storeId: data.storeId,
        }, dbUser.id);

        // Revalidate paths - we'll need the store slug/subdomain for precise revalidation
        // if we wanted to be more specific, but revalidating dashboard/stores is safe.
        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(STORE_SUCCESS_MESSAGES.CREATED, branch);
    });
}
