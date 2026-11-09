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

/**
 * Where to send someone after they sign in or sign up (`?redirect=`), once
 * checked by resolveAuthRedirect: a path of this site, or the full address
 * of a page on the root domain or one of its stores (sales-bajo-checkout-unused-settings.md).
 */
export type AuthRedirect =
  | { kind: 'path'; value: string }
  | { kind: 'url'; value: string };

export interface ResolveAuthRedirectOptions {
  /** Base URL of the app (defaults to NEXT_PUBLIC_APP_URL). */
  appUrl?: string;
  /** Root domain whose stores are allowed (defaults to ROOT_DOMAIN). */
  rootDomain?: string;
}
