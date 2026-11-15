'use server';

import { revalidatePath } from 'next/cache';

import { findUserByIdData } from '@/features/auth/data/findUserById.data';
import { requireAuth } from '@/features/auth/utils';
import { CASH_REGISTERS_SCREEN_ROUTE_PATTERN } from '@/features/cash-registers/constants/cash-registers-routes.constants';
import { BranchDeletedEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { fireLog } from '@/features/global/utils/fire-log';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    BRANCH_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import { getBranchWithStoreData } from '@/features/stores/data/get-branch-with-store.data';
import { stockResolutionSchema } from '@/features/stores/schemas/branch-stock-resolution.schema';
import { deleteBranchService } from '@/features/stores/services/delete-branch.service';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';
import type { BranchStockResolutionInput } from '@/features/stores/types/branch';

/**
 * Delete Branch Server Action
 *
 * Archives a branch after verifying ownership and business rules:
 * - Cannot delete the last branch of a store.
 * - Cannot delete a main branch directly (reassign main first).
 * - If the branch has current stock, stockResolution must say what to do with it.
 *
 * @param branchId - The branch to delete
 * @param storeId  - The owning store (used for ownership check and revalidation)
 * @param stockResolution - Required only when the branch has stock > 0
 */
export async function deleteBranchAction(
    branchId: string,
    storeId: string,
    stockResolution?: BranchStockResolutionInput
) {
    return actionWrapper<void>(async () => {
        const validatedStockResolution = stockResolution
            ? ((await stockResolutionSchema.validate(stockResolution, {
                  abortEarly: true,
                  stripUnknown: true,
              })) as BranchStockResolutionInput)
            : undefined;

        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const accessContext = await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        // Read before archiving — needed for the email below, and the row
        // survives anyway (soft-archive, not a physical delete).
        const branch = await getBranchWithStoreData(branchId, true);

        await deleteBranchService(branchId, storeId, dbUser.id, validatedStockResolution);

        fireLog({
            userId: dbUser.id,
            storeId,
            action: ACTIVITY_ACTIONS.BRANCH_DELETED,
            entityType: ENTITY_TYPES.BRANCH,
            entityId: branchId,
        });

        // Fire-and-forget: notify the owner — an employee with
        // can_manage_branches can archive a branch too, and archiving is
        // irreversible, so the activity log alone never actively reaches
        // the owner (docs/branch-delete.md #90).
        if (branch) {
            void (async () => {
                try {
                    const owner = await findUserByIdData(accessContext.store.ownerId);
                    if (!owner) return;
                    const isOwnerActing = dbUser.id === accessContext.store.ownerId;
                    await sendEmail({
                        to: owner.email,
                        subject: `Sucursal archivada en ${accessContext.store.name}: ${branch.name}`,
                        react: BranchDeletedEmail({
                            email: owner.email,
                            storeName: accessContext.store.name,
                            branchName: branch.name,
                            deletedByEmail: isOwnerActing ? undefined : dbUser.email,
                            stockResolutionType: validatedStockResolution?.type,
                        }),
                    });
                } catch (e) {
                    console.error('[deleteBranchAction] Email send error:', e);
                }
            })();
        }

        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);
        revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');

        return formatSuccess(BRANCH_SUCCESS_MESSAGES.DELETED, undefined);
    });
}
