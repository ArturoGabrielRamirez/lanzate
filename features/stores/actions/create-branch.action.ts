'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import { BRANCH_SUCCESS_MESSAGES, STORE_ERROR_MESSAGES, STORES_REVALIDATE_DASHBOARD_PATH } from '@/features/stores/constants';
import { createBranchSchema, type CreateBranchInput } from '@/features/stores/schemas/schemaFactory';
import { createBranchService } from '@/features/stores/services';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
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

        // Use current branch schema, but we need to ensure storeId is present
        // The schema in factory doesn't include storeId because it's usually
        // passed from the context/URL. For the action, we'll validate it.
        const validatedData = (await createBranchSchema().validate(data, {
            abortEarly: false,
            stripUnknown: true,
        })) as CreateBranchInput;

        if (!data.storeId || typeof data.storeId !== 'string') {
            throw new Error(STORE_ERROR_MESSAGES.STORE_ID_REQUIRED);
        }

        const accessContext = await requireStoreAccessForAction(data.storeId, dbUser.id, 'can_manage_branches');

        const branch = await createBranchService({
            ...validatedData,
            openingHours: validatedData.openingHours as OpeningHours | undefined,
            storeId: data.storeId,
        }, accessContext.store.ownerId, dbUser.id);

        // Fire-and-forget: log branch creation activity
        fireLog({
            userId: dbUser.id,
            storeId: data.storeId,
            action: ACTIVITY_ACTIONS.BRANCH_CREATED,
            entityType: ENTITY_TYPES.BRANCH,
            entityId: branch.id,
        });

        // Revalidate paths - we'll need the store slug/subdomain for precise revalidation
        // if we wanted to be more specific, but revalidating dashboard/stores is safe.
        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.CREATED, branch);
    });
}
