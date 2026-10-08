/**
 * Delete Store Data
 *
 * Soft-closes the store (sets deletedAt) instead of a physical DELETE —
 * mirrors deleteBranchData. Products/Orders/Branches/Payments that reference
 * this storeId must keep a valid storeId for billing, reporting, and legal
 * retention purposes.
 *
 * Also frees up `subdomain` (unique) by suffixing it with the storeId —
 * a closed store's public storefront already 404s regardless (see
 * get-store-public-data.service.ts), so nothing resolves via the old
 * subdomain anyway. Without this, the original name — even the owner's own
 * — can never be reused by a new store, since the closed row keeps holding
 * the unique constraint forever. Mirrors the account-anonymization pattern
 * (email -> deleted-<id>@..., username -> deleted_<id>).
 *
 * Business-rule validation (ownership, open orders) must happen at the
 * service layer, inside the same transaction passed as `tx`.
 *
 * The write itself re-asserts `deletedAt: null` (via updateMany, since a
 * conditional field can't go in a plain update()'s unique where) instead of
 * trusting the caller already locked the row — defense in depth against
 * the race condition this mirrors (docs/store-delete.md §Hallazgos #57): if
 * two concurrent closes somehow both got this far, only the first write
 * actually renames the subdomain; the second is a no-op that throws
 * ALREADY_CLOSED instead of suffixing an already-suffixed subdomain again.
 */

import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';
import { prisma } from '@/lib/prisma';

import type { Prisma } from '@prisma/client';

export async function deleteStoreData(storeId: string, tx?: Prisma.TransactionClient): Promise<void> {
  const client = tx ?? prisma;

  const store = await client.store.findUnique({ where: { id: storeId }, select: { subdomain: true } });
  if (!store) return;

  const { count } = await client.store.updateMany({
    where: { id: storeId, deletedAt: null },
    data: {
      deletedAt: new Date(),
      isEnabled: false,
      storefrontEnabled: false,
      subdomain: `${store.subdomain}-x-${storeId}`,
    },
  });

  if (count === 0) {
    throw new Error(STORE_ERROR_MESSAGES.ALREADY_CLOSED);
  }
}
