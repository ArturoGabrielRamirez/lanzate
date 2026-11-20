
import { ACCOUNT_LIMITS } from '@/features/subscriptions/config/accountLimits.constants';

import type { AccountType } from '@prisma/client';
/**
 * Account limits utility functions
 *
 * Helper functions for checking account limits.
 *
 * @example
 * import { getStoreLimit, hasReachedStoreLimit } from '@/features/subscriptions/config';
 *
 * const limit = getStoreLimit('PRO'); // 5
 * const isAtLimit = hasReachedStoreLimit('FREE', 2); // true
 */

/**
 * Get the store limit for an account type
 */
export function getStoreLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].stores;
}

/**
 * Check if a user has reached their store limit
 */
export function hasReachedStoreLimit(
  accountType: AccountType,
  currentStoreCount: number
): boolean {
  const limit = getStoreLimit(accountType);
  return currentStoreCount >= limit;
}

/**
 * Get the product attribute limit for an account type
 */
export function getProductAttributeLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].productAttributes;
}

/**
 * Check if a product would exceed the attribute limit
 */
export function hasExceededAttributeLimit(
  accountType: AccountType,
  attributeCount: number
): boolean {
  const limit = getProductAttributeLimit(accountType);
  return attributeCount > limit;
}

/**
 * Get the product limit per store for an account type
 */
export function getProductsPerStoreLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].productsPerStore;
}

/**
 * Check if a store has reached its product limit for an account type
 */
export function hasReachedProductsPerStoreLimit(
  accountType: AccountType,
  currentProductCount: number
): boolean {
  const limit = getProductsPerStoreLimit(accountType);
  return currentProductCount >= limit;
}

/**
 * Get the branch limit per store for an account type
 */
export function getBranchesPerStoreLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].branchesPerStore;
}

/**
 * Check if a store has reached its branch limit for an account type
 */
export function hasReachedBranchesPerStoreLimit(
  accountType: AccountType,
  currentBranchCount: number
): boolean {
  const limit = getBranchesPerStoreLimit(accountType);
  return currentBranchCount >= limit;
}

/**
 * Get the employee limit per store for an account type
 */
export function getEmployeesPerStoreLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].employeesPerStore;
}

/**
 * Check if a store has reached its employee limit for an account type.
 * The count includes both active employees AND pending invitations.
 */
export function hasReachedEmployeesPerStoreLimit(
  accountType: AccountType,
  currentCount: number
): boolean {
  const limit = getEmployeesPerStoreLimit(accountType);
  return currentCount >= limit;
}

/**
 * Get the active cash registers limit per branch for an account type
 */
export function getCashRegistersPerBranchLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].cashRegistersPerBranch;
}

/**
 * Check if a branch has reached its active cash registers limit for an
 * account type (the store owner's plan)
 */
export function hasReachedCashRegistersPerBranchLimit(
  accountType: AccountType,
  currentActiveRegisterCount: number
): boolean {
  const limit = getCashRegistersPerBranchLimit(accountType);
  return currentActiveRegisterCount >= limit;
}

/**
 * Get AI calls limit per month for an account type
 */
export function getAiCallsPerMonthLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].aiCallsPerMonth;
}

/**
 * Get AI tokens limit per month for an account type
 */
export function getAiTokensPerMonthLimit(accountType: AccountType): number {
  return ACCOUNT_LIMITS[accountType].aiTokensPerMonth;
}
