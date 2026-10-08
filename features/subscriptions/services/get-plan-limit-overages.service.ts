/**
 * Get Plan Limit Overages Service
 *
 * Compares a user's current resource usage (owned stores, and per-store
 * branches/employees/products) against their active plan's limits, so the
 * billing UI can surface a "you're over your plan" notice.
 *
 * Plan limits are only enforced at creation time (hasReached*Limit, called
 * from create-store/branch/product and sendInvitationService) — nothing
 * re-validates existing resources when accountType drops (e.g. a cancelled
 * MercadoPago subscription reverting to FREE, see
 * handle-subscription-preapproval-updated.service.ts). This is a deliberate
 * grandfathering choice, not an oversight: auto-closing a merchant's live
 * stores/branches would be far more disruptive than the inconsistency it
 * "fixes", and would break the pattern every other flow in this app follows
 * (soft-close + grace period, never surprise-destroy). This service only
 * makes the overage visible — it never enforces or changes anything
 * (docs/account-store-branch-lifecycle.md §7, #16).
 *
 * @param userId - Database ID of the store owner
 * @param accountType - The user's current (already-resolved) account type
 */

import { countStoreEmployeesData } from '@/features/employees/data/count-store-employees.data';
import {
  countStoreBranchesData,
  countStoreProductsData,
  findUserOwnedStoresBriefData,
} from '@/features/stores/data';
import { ACCOUNT_LIMITS } from '@/features/subscriptions/config';
import type {
  PlanLimitOverages,
  StoreLimitOverages,
} from '@/features/subscriptions/types/plan-limits.types';

import type { AccountType } from '@prisma/client';

export async function getPlanLimitOveragesService(
  userId: string,
  accountType: AccountType,
): Promise<PlanLimitOverages> {
  const limits = ACCOUNT_LIMITS[accountType];

  const ownedStores = await findUserOwnedStoresBriefData(userId);

  const stores =
    ownedStores.length > limits.stores
      ? { current: ownedStores.length, limit: limits.stores }
      : undefined;

  const perStoreResults = await Promise.all(
    ownedStores.map(async (store): Promise<StoreLimitOverages> => {
      const [branches, employees, products] = await Promise.all([
        countStoreBranchesData(store.id),
        countStoreEmployeesData(store.id),
        countStoreProductsData(store.id),
      ]);

      const entry: StoreLimitOverages = { storeId: store.id, storeName: store.name };

      if (branches > limits.branchesPerStore) {
        entry.branches = { current: branches, limit: limits.branchesPerStore };
      }
      if (employees > limits.employeesPerStore) {
        entry.employees = { current: employees, limit: limits.employeesPerStore };
      }
      if (products > limits.productsPerStore) {
        entry.products = { current: products, limit: limits.productsPerStore };
      }

      return entry;
    }),
  );

  const perStore = perStoreResults.filter(
    (entry) => entry.branches || entry.employees || entry.products,
  );

  return { stores, perStore };
}
