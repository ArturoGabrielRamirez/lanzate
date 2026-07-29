import type { AccountLimits } from '@/features/subscriptions/types/subscription';

import type { AccountType } from '@prisma/client';

export type { AccountLimits };

/**
 * Centralized account limits configuration
 *
 * Defines resource limits for each account type (FREE, PRO, ENTERPRISE).
 * All limit checks across the application should reference this config
 * to ensure consistency.
 *
 * Limits:
 * - stores: Maximum number of stores a user can create
 * - productAttributes: Maximum number of custom attributes per product
 * - employeesPerStore: Maximum number of employees (active + pending) per store
 *
 * @example
 * import { ACCOUNT_LIMITS } from '@/features/subscriptions/config';
 *
 * const storeLimit = ACCOUNT_LIMITS.FREE.stores; // 2
 * const attrLimit = ACCOUNT_LIMITS.FREE.productAttributes; // 5
 * const isUnlimited = ACCOUNT_LIMITS.ENTERPRISE.stores === Infinity; // true
 */
export const ACCOUNT_LIMITS: Record<AccountType, AccountLimits> = {
  FREE: {
    stores: 2,
    productAttributes: 5,
    productsPerStore: 1000,
    branchesPerStore: 3,
    employeesPerStore: 1,
    aiCallsPerMonth: 20,
    aiTokensPerMonth: 100_000,
  },
  PRO: {
    stores: 5,
    productAttributes: 50,
    productsPerStore: 10_000,
    branchesPerStore: 10,
    employeesPerStore: Infinity,
    aiCallsPerMonth: 200,
    aiTokensPerMonth: 1_000_000,
  },
  ENTERPRISE: {
    stores: Infinity,
    productAttributes: Infinity,
    productsPerStore: Infinity,
    branchesPerStore: Infinity,
    employeesPerStore: Infinity,
    aiCallsPerMonth: 2_000,
    aiTokensPerMonth: 10_000_000,
  },
} as const;
