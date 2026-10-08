import { isPendingDeletion } from '@/features/profile/utils/deletion-calculator';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

/**
 * Is Store Owner Pending Deletion Data
 *
 * True when EITHER the store's owner OR the user performing the action has
 * an active (not cancelled) account-deletion request. Used to freeze
 * operations that would leave a store in an inconsistent state if it ends
 * up force-closed mid-grace-period:
 * - Inviting / resending / accepting invitations for new employees
 * - Creating/archiving branches
 * - Creating/deleting products, variants, and bundles
 * - POS sales
 *
 * Two independent risks collapse into this one check:
 * - The store's OWNER is winding down: an employee could keep creating new
 *   commitments (sales, products, hires) in a store about to be orphaned,
 *   while the owner is locked out of the dashboard and can't even see it
 *   happening (docs/account-store-branch-lifecycle.md §1.2/§7 #14).
 * - The ACTOR is winding down: the route-level gate
 *   (features/auth/utils/deletionGate.ts) is page-render-only and has no
 *   effect on a direct Server Action call (e.g. a stale tab that was open
 *   before the deletion request) — without this second half, a user who
 *   just asked to delete their own account could still create/delete
 *   things in ANY store they're an employee of, including one whose owner
 *   isn't deleting anything at all.
 *
 * Delegates the actual "is this request still pending" check to
 * `isPendingDeletion` (features/profile/utils/deletion-calculator.ts) — the
 * declared single source of truth for that 3-field predicate — instead of
 * redeclaring it locally. Keeping a second copy here used to only check 2 of
 * the 3 fields (missing `isAnonymized`), which happened to agree with
 * `isPendingDeletion` today only because the anonymization cron never clears
 * `deletionRequestedAt`/`isDeletionCancelled` when it anonymizes a row — a
 * coincidence, not a guarantee (docs/branch-create.md #78).
 *
 * Accepts an optional `tx` so callers inside a transaction read the same
 * tx-scoped snapshot instead of a separate connection.
 *
 * `actorUserId` is optional: callers where the actor isn't a business actor
 * at all (a storefront buyer/guest placing an order has nothing to do with
 * whether THEY personally are deleting their account — only whether the
 * STORE's owner is) omit it and get just the owner-side check.
 */
export async function isStoreOwnerPendingDeletionData(
  storeId: string,
  actorUserId?: string,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  const client = tx ?? prisma;

  const store = await client.store.findUnique({
    where: { id: storeId },
    select: {
      owner: {
        select: { id: true, deletionRequestedAt: true, isDeletionCancelled: true, isAnonymized: true },
      },
    },
  });

  if (!store) return false;

  if (isPendingDeletion(store.owner)) return true;

  // Owner already checked above — only query the actor separately when one
  // was actually passed, and it's a different person (an employee acting
  // on someone else's store). Covers the common case (owner acting on
  // their own store, no actor passed at all, or an actor who isn't pending
  // deletion either) with a single query.
  if (!actorUserId || actorUserId === store.owner.id) return false;

  const actor = await client.user.findUnique({
    where: { id: actorUserId },
    select: { deletionRequestedAt: true, isDeletionCancelled: true, isAnonymized: true },
  });

  return !!actor && isPendingDeletion(actor);
}
