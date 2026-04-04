/**
 * Store Stats Component Types
 *
 * Type definitions for the StoreStats component and related data fetching.
 */

import type { AccountType, Store } from '@prisma/client';

/**
 * Serializable version of Store with taxRate as number (not Prisma Decimal).
 * Use this when passing store data from Server Components to Client Components.
 */
export type SerializableStore = Omit<Store, 'taxRate'> & { taxRate: number };

/**
 * Props for StoreStats component
 *
 * @property stores - Array of user's stores (max 2 for dashboard display)
 * @property accountType - User's account type for store limit checking
 * @property totalCount - Total number of stores (may be more than stores.length)
 */
export interface StoreStatsProps {
  stores: SerializableStore[];
  accountType: AccountType;
  totalCount: number;
}

/**
 * Response from getUserStoresAction
 */
export interface UserStoresData {
  stores: SerializableStore[];
  accountType: AccountType;
  totalCount: number;
}

/**
 * Props for StoreStatsSkeleton component
 */
export interface StoreStatsSkeletonProps {
  /** Number of skeleton cards to show */
  cardCount?: number;
}

/**
 * Props for DashboardHeader component
 */
export interface DashboardHeaderProps {
  userName: string | null;
  userEmail: string;
}

/**
 * Props for SectionHeader component
 */
export interface SectionHeaderProps {
  /** Section title */
  title: string;
  /** Optional count to display in parentheses */
  count?: number;
  /** Optional link destination - shows "Ver más" link if provided */
  href?: string;
  /** Custom link text (default: "Ver más →") */
  linkText?: string;
  /** Additional CSS classes */
  className?: string;
}
