'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { StoreClosedEmail } from '@/features/global/components/email-templates';
import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { sendEmail } from '@/features/global/services/email.service';
import { fireLog } from '@/features/global/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { STORE_ERROR_MESSAGES, STORE_SUCCESS_MESSAGES, STORES_REVALIDATE_DASHBOARD_PATH, STORES_REVALIDATE_PATH } from '@/features/stores/constants';
import { deleteStoreService } from '@/features/stores/services/delete-store.service';

/**
 * Delete Store Server Action
 *
 * Deletes a store by ID, verifying the authenticated user is the owner.
 * Revalidates dashboard and stores pages after successful deletion.
 *
 * Flow:
 * 1. Validate storeId is provided
 * 2. Authenticate user via requireAuth (gets both authUser and dbUser)
 * 3. Delete store via deleteStoreService (handles ownership verification)
 * 4. Fire-and-forget: log STORE_DELETED activity
 * 5. Revalidate affected pages
 * 6. Return success response
 *
 * @param storeId - The ID of the store to delete
 * @returns ServerResponse with success or error message
 *
 * @example
 * ```tsx
 * const result = await deleteStoreAction(storeId);
 * if (!result.hasError) {
 *   // Store deleted, redirect to dashboard
 *   redirect('/dashboard');
 * }
 * ```
 */
export async function deleteStoreAction(storeId: string) {
  return actionWrapper<null>(async () => {
    if (!storeId || storeId.trim() === '') {
      throw new Error(STORE_ERROR_MESSAGES.STORE_ID_REQUIRED);
    }

    const { dbUser } = await requireAuth();

    const { subdomain, name, unresolvedBatchItems, cashLeftInRegisters, pendingSupplierPaymentIds } =
      await deleteStoreService(storeId, dbUser.id);

    // Fire-and-forget: log store deletion activity — never block the main response.
    // When the store closes with batches still on hold (PENDING_CREDIT) or batch
    // adjustments still PENDING, attach them to metadata — this closure is the last
    // moment anyone can see them, since every action on that flow resolves the store
    // by the now-renamed subdomain (docs/inventory-store-close.md hallazgo 1).
    const hasUnresolvedBatchItems =
      unresolvedBatchItems.pendingHoldBatchIds.length > 0 || unresolvedBatchItems.pendingAdjustmentIds.length > 0;

    // Same for the cash registers (cajas spec §4.12, Q3): closing does not ask to
    // withdraw the cash left in the registers nor to resolve the pending supplier
    // payments — they are written down here, the last place anyone can see them.
    const metadata: Record<string, unknown> = {
      ...(hasUnresolvedBatchItems ? unresolvedBatchItems : {}),
      ...(cashLeftInRegisters?.length ? { cashLeftInRegisters } : {}),
      ...(pendingSupplierPaymentIds?.length ? { pendingSupplierPaymentIds } : {}),
    };

    fireLog({
      userId: dbUser.id,
      storeId: storeId,
      action: ACTIVITY_ACTIONS.STORE_DELETED,
      entityType: ENTITY_TYPES.STORE,
      entityId: storeId,
      ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
    });

    // Fire-and-forget: written confirmation of the closure — the dashboard
    // itself becomes unreachable right after this (see docs/store-delete.md
    // §Decisiones de negocio), so this email is the only durable record the
    // owner gets if they lose the client-side toast (refresh, closed tab,
    // flaky connection right after submit — docs/store-delete.md #59). Only
    // sent for this manual, self-service close — the forced close of an
    // abandoned account's stores never reaches this action, and by that
    // point the owner's real email is already gone (overwritten during
    // account-deletion anonymization).
    sendEmail({
      to: dbUser.email,
      subject: `Tu tienda ${name} fue cerrada`,
      react: StoreClosedEmail({ email: dbUser.email, storeName: name }),
    }).catch((e) => console.error('[deleteStoreAction] Email send error:', e));

    revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH, 'page');
    revalidatePath(STORES_REVALIDATE_PATH, 'page');

    // Bust the ISR cache for the public storefront — otherwise it keeps
    // serving the deleted store (and its now-gone products) for up to
    // `revalidate` seconds. 'layout' invalidates the whole subtree
    // (root, products list, product detail pages, checkout, my-orders).
    revalidatePath(`/s/${subdomain}`, 'layout');

    return formatSuccess(STORE_SUCCESS_MESSAGES.DELETED, null);
  });
}
