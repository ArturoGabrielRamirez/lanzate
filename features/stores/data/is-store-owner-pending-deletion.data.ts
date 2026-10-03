import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Is Store Owner Pending Deletion Data
 *
 * True when the store's OWNER (not necessarily the person calling) ever
 * requested account deletion and never cancelled it. Used to:
 * - Freeze new POS sales for the whole store — owner and employees alike —
 *   so no order can ever be left stranded if the store ends up force-closed
 *   with nobody around to resolve it (create-pos-order.action.ts). Existing
 *   orders stay manageable (add-order-payment, cancel-order, etc. don't
 *   call this).
 * - Block the owner from manually closing the store while deletion is
 *   pending (delete-store.service.ts) — closing is terminal (no "reopen"),
 *   so doing it mid-grace-period would leave the store permanently gone
 *   even if the owner cancels the account deletion afterwards. See
 *   docs/account-store-branch-lifecycle.md §2.2.
 * - Freeze creating/deleting products, variants, and bundles (create-product,
 *   duplicate-product, create-bundle, delete-product(-by-subdomain),
 *   delete-variant, delete-bundle, and the 'delete' branch of
 *   bulk-update-products — update-only actions are left alone, same
 *   create/delete-vs-edit line as branches) and inviting/onboarding new
 *   employees (invite-employee, resend-invitation,
 *   invitation-acceptance.service.ts's acceptInvitationService — edit/remove/
 *   cancel/decline are left alone, they only revoke access). See
 *   docs/account-store-branch-lifecycle.md §7, hallazgo principal, punto 6.
 *
 * Deliberately does NOT exclude anonymized owners the way
 * profile/utils/deletion-calculator.ts's isPendingDeletion does — that
 * exclusion makes sense for the owner's own navigation gate (nothing left
 * to cancel once anonymized), but here it would reopen both POS and manual
 * closure during the gap between the anonymization cron (03:00 UTC) and the
 * force-close cron (03:30 UTC) if the latter is ever delayed. The condition
 * here stays true until the deletion is cancelled, full stop — by the time
 * the store actually force-closes, `requireStoreAccessForAction`'s CLOSED
 * check (and, for the close flow, the ALREADY_CLOSED check) takes over
 * anyway, so this doesn't need its own "stop once closed" case.
 *
 * Accepts an optional `tx` so callers that re-check invariants inside a
 * transaction (delete-store.service.ts) read the same tx-scoped snapshot as
 * the rest of their checks, instead of a separate connection.
 */
export async function isStoreOwnerPendingDeletionData(
  storeId: string,
  tx?: Prisma.TransactionClient
): Promise<boolean> {
  const client = tx ?? prisma;

  const store = await client.store.findUnique({
    where: { id: storeId },
    select: {
      owner: {
        select: { deletionRequestedAt: true, isDeletionCancelled: true },
      },
    },
  });

  if (!store) return false;

  return !!store.owner.deletionRequestedAt && !store.owner.isDeletionCancelled;
}
