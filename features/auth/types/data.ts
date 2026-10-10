/**
 * Auth Data Layer Types
 *
 * Type definitions for auth data layer functions.
 */

import type { User } from '@prisma/client';

/**
 * Derived from Prisma User — the required creation fields (id/timestamps are auto-generated).
 */
export type CreateUserParams = Pick<User, 'email' | 'username' | 'supabaseId'> & {
  displayName?: string | null;
  signupIpAddress?: string | null;
  signupUserAgent?: string | null;
};

/**
 * Minimal user shape returned by data functions that only need the DB id.
 * Used as the return type for lookups that resolve an external ID (e.g. Facebook)
 * to our internal User row.
 */
export interface DbUserIdResult {
  id: string;
}

/**
 * Derived from Prisma User — only the fields that can be updated.
 */
export type UpdateUserParams = Partial<
  Pick<User, 'email' | 'username' | 'displayName' | 'claimPromptDismissedAt'>
>;

/**
 * ClaimableOrder
 *
 * Represents a single anonymous order that can be linked to the authenticated
 * user's account. Fields are pre-serialized (Decimal → number, Date → ISO string)
 * so the value is safe to pass from server to client components.
 */
export type ClaimableOrder = {
  id: string;
  saleNumber: number;
  /** ISO 8601 timestamp string */
  createdAt: string;
  /** Serialized total (Decimal → number) */
  total: number;
  currency: string;
  itemCount: number;
  store: { name: string };
  branch: { name: string };
};

/**
 * PaginatedGlobalOrders
 *
 * Returned by getGlobalBuyerOrdersData — includes the page slice and the
 * total row count needed to compute totalPages on the caller side.
 */
export type PaginatedGlobalOrders = {
  orders: GlobalBuyerOrder[];
  total: number;
};

/**
 * GlobalBuyerOrder
 *
 * Represents a single order in the cross-store buyer order list.
 * Fields are pre-serialized (Decimal → number, Date → ISO string).
 */
export type GlobalBuyerOrder = {
  id: string;
  saleNumber: number;
  /** ISO 8601 timestamp string */
  createdAt: string;
  /** ISO 8601 timestamp string — used to sort recently-claimed orders to the top */
  updatedAt: string;
  /** Serialized total (Decimal → number) */
  total: number;
  currency: string;
  lifecycleStatus: string;
  itemCount: number;
  store: { name: string };
  branch: { name: string };
};
