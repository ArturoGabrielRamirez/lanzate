'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { updateBranchPaymentMethodsData } from '@/features/stores/data/update-branch-payment-methods.data';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import { updateBranchPaymentMethodsSchema } from '@/features/stores/schemas/branch-payment-methods.schema';
import type { UpdateBranchPaymentMethodsInput } from '@/features/stores/types/branch-payment-methods.types';

/**
 * Update Branch Payment Methods Server Action
 *
 * Validates and persists payment method configurations for a branch.
 * Uses upsert semantics so each call is idempotent for the given set of methods.
 *
 * Flow:
 * 1. Validate input with Yup schema
 * 2. Authenticate user via requireAuth
 * 3. Verify store access via requireStoreAccessForAction('can_manage_branches') —
 *    same permission required to create/edit the branch itself. Previously this
 *    checked ownership only (getOwnedStoreByIdData), which silently blocked any
 *    employee with can_manage_branches from ever configuring payment methods for
 *    a branch they're otherwise allowed to manage (docs/account-store-branch-lifecycle.md §7).
 * 4. Persist changes via updateBranchPaymentMethodsData (transaction)
 * 5. Revalidate relevant Next.js cache paths
 * 6. Return updated records
 *
 * @param input - Object containing branchId, storeId, and methods array
 * @returns ServerResponse with upserted records or error
 */
export async function updateBranchPaymentMethodsAction(
    input: UpdateBranchPaymentMethodsInput
) {
    return actionWrapper(async () => {
        const validatedInput = await updateBranchPaymentMethodsSchema.validate(input, {
            abortEarly: true,
            stripUnknown: true,
        });

        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(validatedInput.storeId, dbUser.id, 'can_manage_branches');

        const result = await updateBranchPaymentMethodsData(
            validatedInput.branchId,
            validatedInput.storeId,
            validatedInput.methods as UpdateBranchPaymentMethodsInput['methods']
        );

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);
        revalidatePath(`/[locale]/dashboard/[storeSlug]/branches/${validatedInput.branchId}`);

        return formatSuccess(
            BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.UPDATE_SUCCESS,
            result
        );
    });
}
