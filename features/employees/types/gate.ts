import type { AccountType } from '@prisma/client';

/**
 * Props for InviteEmployeeButtonGate component
 *
 * Wraps the employee invitation button with access control based on account limits.
 * The count should include both active employees AND pending invitations.
 */
export interface InviteEmployeeButtonGateProps {
  /** Current number of employees (active + pending invitations combined) */
  currentEmployeeCount: number;
  /** User's account type (FREE, PRO, ENTERPRISE) */
  accountType: AccountType;
  /** Store ID to invite employee for */
  storeId: string;
  /** Store subdomain for invitation links */
  subdomain: string;
  /** Optional className for styling customization */
  className?: string;
}
