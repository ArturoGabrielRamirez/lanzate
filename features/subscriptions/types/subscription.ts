/**
 * Subscription feature type definitions
 *
 * Re-exports Prisma types and creates extended types for relations
 * following models.md pattern for Prisma type reuse
 */

import type { Subscription as PrismaSubscription, AccountType } from '@prisma/client';

/**
 * Account limits configuration type
 */
export interface AccountLimits {
  stores: number;
  productAttributes: number;
  productsPerStore: number;
  branchesPerStore: number;
  employeesPerStore: number;
  /** Active cash registers per branch (cash registers spec §4.2) */
  cashRegistersPerBranch: number;
  aiCallsPerMonth: number;
  aiTokensPerMonth: number;
}

/**
 * Plan configuration type
 */
export interface PlanConfig {
  price: number;
  displayNameKey: string;
  descriptionKey: string;
  currency: string;
  billingFrequency: number;
}

/**
 * Paid plans only (excludes FREE)
 */
export type PaidPlan = Exclude<AccountType, 'FREE'>;

/**
 * Base Subscription type from Prisma
 *
 * Re-exported from @prisma/client to maintain single source of truth
 */
export type Subscription = PrismaSubscription;

/**
 * AccountType enum from Prisma
 *
 * Possible values: FREE, PRO, ENTERPRISE
 */
export { AccountType };
