/**
 * Store Stats Component Types
 *
 * Type definitions for the StoreStats component and related data fetching.
 */

import type { UserStoreItem } from '@/features/employees/types/employee.types';

import type { AccountType } from '@prisma/client';


/**
 * Props for StoreStats component
 *
 * @property stores - Array of user's stores (max 2 for dashboard display)
 * @property accountType - User's account type for store limit checking
 * @property totalCount - Total number of stores (may be more than stores.length)
 */
export interface StoreStatsProps {
  stores: UserStoreItem[];
  accountType: AccountType;
  totalCount: number;
  userId: string;
}

/**
 * Response from getUserStoresAction
 */
export interface UserStoresData {
  stores: UserStoreItem[];
  accountType: AccountType;
  totalCount: number;
  userId: string;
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
  isNewUser: boolean;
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
