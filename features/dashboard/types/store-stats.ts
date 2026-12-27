/**
 * Store Stats Component Types
 *
 * Type definitions for the StoreStats component and related data fetching.
 */

import type { UserStoreItem } from '@/features/employees/types/employee.types';

import type { AccountType } from '@prisma/client';
import type { ReactNode } from 'react';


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
  /** The stores could not be loaded: show an error instead of the (empty) list or the first-step hero. */
  loadFailed?: boolean;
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
  /** Number of store cards to show before the "new store" card */
  storeCards?: number;
  /** The user has no stores yet: show the single "first store" card skeleton */
  firstStore?: boolean;
}

/**
 * Props for SectionHeader component
 */
export interface SectionHeaderProps {
  /** Section title */
  title: string;
  /** Optional count to display in parentheses */
  count?: number;
  /** Loading state: the title is real, the count shows as a gray bar inside the parentheses */
  loading?: boolean;
  /** Optional link destination - shows "Ver más" link if provided */
  href?: string;
  /** Custom link text (default: "Ver más →") */
  linkText?: string;
  /** Shown instead of the link on mobile (below md); the link stays on desktop */
  mobileAction?: ReactNode;
  /** Additional CSS classes */
  className?: string;
}
