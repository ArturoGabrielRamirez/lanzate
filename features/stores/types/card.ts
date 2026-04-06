/**
 * Store Card Types
 *
 * Props interfaces for store card components used in grids/lists.
 */

import type { AccountType, Store } from '@prisma/client';

/**
 * Serializable version of Store with taxRate as number (not Prisma Decimal).
 * Use this when passing store data from Server Components to Client Components.
 */
export type SerializableStore = Omit<Store, 'taxRate'> & { taxRate: number };

/**
 * Props for StoreCard component
 *
 * Individual store card with animation support.
 */
export interface StoreCardProps {
  /** Store data to display */
  store: SerializableStore;
  /** Index for staggered animation (optional) */
  index?: number;
  /** Delay multiplier for animation (default: 0.1) */
  animationDelay?: number;
}

/**
 * Props for NewStoreCard component
 *
 * Card for creating a new store, with access control.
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
 *
 * Grid container that composes StoreCard and NewStoreCard.
 */
export interface StoresGridProps {
  /** Array of stores to display */
  stores: SerializableStore[];
  /** User's account type */
  accountType: AccountType;
  /** Total count of stores (may differ from stores.length if paginated) */
  totalCount: number;
  /** Delay multiplier for animations (default: 0.1) */
  animationDelay?: number;
  /** Whether to show the "new store" card (default: true) */
  showNewStoreCard?: boolean;
}
