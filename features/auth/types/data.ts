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
export type UpdateUserParams = Partial<Pick<User, 'email' | 'username' | 'displayName'>>;
