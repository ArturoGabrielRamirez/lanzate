/**
 * Authentication feature type definitions
 */

import type { User } from '@prisma/client';

/**
 * User with stores count
 *
 * Extended Prisma User that includes the number of stores owned
 */
export type UserWithStores = User & {
  storesCount: number;
};
