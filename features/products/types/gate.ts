import type { AccountType } from '@prisma/client';

/**
 * Props for AddProductButtonGate component
 *
 * Wraps the product creation button with access control based on account limits
 * and employee permissions.
 */
export interface AddProductButtonGateProps {
  /** Current number of products in the store */
  currentProductCount: number;
  /** User's account type (FREE, PRO, ENTERPRISE) */
  accountType: AccountType;
  /** Store ID to create product in */
  storeId: string;
  /** Optional className for styling customization */
  className?: string;
  /** Whether the current user can create products (default true) */
  canCreate?: boolean;
  /** Hides the button's text label below the `md` breakpoint, leaving only the icon visible */
  hideTextOnMobile?: boolean;
}
