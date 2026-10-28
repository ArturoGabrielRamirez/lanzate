'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { BRANCH_DIFF_FIELDS } from '@/features/global/constants/activity-diff-fields.constants';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getChangedFields, toFieldsChangedDetail } from '@/features/global/utils/get-changed-fields';
import {
  BRANCH_SUCCESS_MESSAGES,
  STORE_ERROR_MESSAGES,
  STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getBranchForEditData } from '@/features/stores/data/get-branch-for-edit.data';
import { createBranchSchema } from '@/features/stores/schemas/schemaFactory';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { updateBranchService } from '@/features/stores/services/update-branch.service';
import type { Branch } from '@/features/stores/types/branch';

/**
 * Update Branch Server Action
 *
 * Updates an existing branch with the provided fields.
 *
 * Flow:
 * 1. Authenticate user via requireAuth
 * 2. Validate input using partial createBranchSchema (all fields optional)
 * 3. Call updateBranchService to verify ownership and persist changes
 * 4. Log activity via fireLog
 * 5. Revalidate branch list and detail paths
 * 6. Return updated branch
 *
 * @param branchId - The branch ID to update
 * @param storeId - The store ID to verify ownership
 * @param input - Partial branch update input
 * @returns ServerResponse with updated branch or error
 */
export async function updateBranchAction(
    branchId: string,
    storeId: string,
    input: Record<string, unknown>
) {
    return actionWrapper<Branch>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        const partialSchema = createBranchSchema().partial();
        const validatedInput = await partialSchema.validate(input, {
            abortEarly: false,
            stripUnknown: true,
        });

        const before = await getBranchForEditData(branchId);
        const updatedBranch = await updateBranchService(branchId, storeId, validatedInput);
        const changed = getChangedFields(before, validatedInput as Record<string, unknown>, BRANCH_DIFF_FIELDS);

        // Fire-and-forget: log branch update activity
        fireLog({
            userId: dbUser.id,
            storeId,
            action: ACTIVITY_ACTIONS.BRANCH_UPDATED,
            entityType: ENTITY_TYPES.BRANCH,
            entityId: branchId,
            detail: toFieldsChangedDetail(changed),
        });

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);
        revalidatePath(`/[locale]/dashboard/[storeSlug]/branches/${branchId}`);

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.UPDATED, updatedBranch);
    });
}
