import type { AccountType } from '@prisma/client';

/**
 * Props for CreateStoreButtonGate component
 *
 * Wraps CreateStoreButton with access control based on account limits
 */
export interface CreateStoreButtonGateProps {
  /** Current number of stores the user has */
  currentStoreCount: number;
  /** User's account type (FREE, PRO, ENTERPRISE) */
  accountType: AccountType;
  /** Optional className for styling customization */
  className?: string;
  /** Optional DOM id — e.g. so the onboarding tour can target this specific instance */
  id?: string;
}

/**
 * Props for AddBranchButtonGate component
 *
 * Wraps the branch creation button with access control based on account limits.
 */
export interface AddBranchButtonGateProps {
  /** Current number of branches in the store */
  currentBranchCount: number;
  /** User's account type (FREE, PRO, ENTERPRISE) */
  accountType: AccountType;
  /** Store ID to create branch in */
  storeId: string;
  /** Optional className for styling customization */
  className?: string;
}
