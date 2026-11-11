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
 * - cashRegistersPerBranch: Maximum number of active cash registers per branch
 *
 * @example
 * import { ACCOUNT_LIMITS } from '@/features/subscriptions/config';
 *
 * const storeLimit = ACCOUNT_LIMITS.FREE.stores; // 1
 * const attrLimit = ACCOUNT_LIMITS.FREE.productAttributes; // 3
 * const proStores = ACCOUNT_LIMITS.PRO.stores; // 3
 */
export const ACCOUNT_LIMITS: Record<AccountType, AccountLimits> = {
  // Emprendedor que arranca: 1 tienda, catálogo chico, equipo mínimo
  FREE: {
    stores: 1,
    productAttributes: 3,
    productsPerStore: 50,
    branchesPerStore: 2,
    employeesPerStore: 3,
    cashRegistersPerBranch: 1,
    aiCallsPerMonth: 10,
    aiTokensPerMonth: 50_000,
  },
  // Comercio establecido: múltiples sedes, catálogo amplio, equipo real
  PRO: {
    stores: 3,
    productAttributes: 15,
    productsPerStore: 2_000,
    branchesPerStore: 10,
    employeesPerStore: 20,
    cashRegistersPerBranch: 5,
    aiCallsPerMonth: 200,
    aiTokensPerMonth: 1_000_000,
  },
  // Cadena / franquicia: escala multi-tienda con volumen alto
  ENTERPRISE: {
    stores: 10,
    productAttributes: 50,
    productsPerStore: 20_000,
    branchesPerStore: 50,
    employeesPerStore: 100,
    cashRegistersPerBranch: 20,
    aiCallsPerMonth: 2_000,
    aiTokensPerMonth: 10_000_000,
  },
} as const;
