/**
 * Store Card Types
 *
 * Props interfaces for store card components used in grids/lists.
 */

import type { UserStoreItem } from '@/features/employees/types/employee.types';
import type { SerializedStore } from '@/features/stores/types/store';

import type { AccountType } from '@prisma/client';

/**
 * Props for StoreCard component
 */
export interface StoreCardProps {
  /** Store data to display */
  store: SerializedStore;
  /** Index for staggered animation (optional) */
  index?: number;
  /** Delay multiplier for animation (default: 0.1) */
  animationDelay?: number;
  /** Role of the current user in relation to this store */
  role?: 'OWNER' | 'EMPLOYEE';
}

/**
 * Props for NewStoreCard component
 */
export interface NewStoreCardProps {
  /** Current number of stores user has */
  currentStoreCount: number;
  /** User's account type for limit checking */
  accountType: AccountType;
  /** Index for staggered animation (optional) */
  index?: number;
  /** Delay multiplier for animation (default: 0.1) */
  animationDelay?: number;
}

/**
 * Props for StoresGrid component
 */
export interface StoresGridProps {
  /** Array of stores to display with role discriminant */
  stores: UserStoreItem[];
  /** User's account type */
  accountType: AccountType;
  /** Total count of stores (may differ from stores.length if paginated) */
  totalCount: number;
  /** Delay multiplier for animations (default: 0.1) */
  animationDelay?: number;
  /** Whether to show the "new store" card (default: true) */
  showNewStoreCard?: boolean;
  /** Max cards to show on mobile (to avoid multi-row layout) */
  mobileLimit?: number;
  /** Show the Lanzatito AI card as the last item in the grid (dashboard only) */
  showNaviCard?: boolean;
  /** Store ID for the Lanzatito inline chat card (first owned store) */
  lanzatitoStoreId?: string | null;
  /** Store subdomain for the Lanzatito inline chat card (used for product links) */
  lanzatitoStoreSubdomain?: string;
  /** DB user ID for the Lanzatito inline chat card quota checks */
  lanzatitoUserId?: string;
}
