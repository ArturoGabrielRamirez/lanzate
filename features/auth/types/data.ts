/**
 * Auth Data Layer Types
 *
 * Type definitions for auth data layer functions.
 */

import type { User } from '@prisma/client';

/**
 * Derived from Prisma User — the required creation fields (id/timestamps are auto-generated).
 */
export type CreateUserParams = Pick<User, 'email' | 'username' | 'supabaseId'>;

/**
 * Derived from Prisma User — only the fields that can be updated.
 */
export type UpdateUserParams = Partial<Pick<User, 'email' | 'username'>>;
