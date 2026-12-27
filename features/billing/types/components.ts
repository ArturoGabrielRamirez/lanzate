/**
 * Billing Component Props
 *
 * All component prop types for the billing feature.
 */

import type { Payment, SubscriptionStatus } from '@/features/billing/types/billing';
import type { PaidPlan } from '@/features/subscriptions/config';

import type { AccountType, PaymentStatus } from '@prisma/client';

/**
 * Props for the BillingPageHeader component
 */
export interface BillingPageHeaderProps {
  title: string;
  subtitle: string;
}

/**
 * BillingPageProps
 *
 * Props for the billing history page at /[locale]/profile/billing.
 */
export type BillingPageProps = {
  searchParams: Promise<{ page?: string; pageSize?: string; status?: string }>;
};

/**
 * Props for the BillingHistoryPaginator component
 */
export type BillingHistoryPaginatorProps = {
  currentPage: number;
  pageSize: number;
  totalItems: number;
};

/**
 * Props for the PaymentStatusBadge component
 */
export interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  className?: string;
}

/**
 * Props for the BillingHistoryTable component
 *
 * @property payments - Array of payment records to display
 * @property subscriptionId - The subscription ID for fetching more data
 * @property initialPagination - Initial pagination state from server
 * @property emptyMessage - Custom message to show when no payments
 */
export interface BillingHistoryTableProps {
  payments: Payment[];
  subscriptionId?: string;
  initialPagination?: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  emptyMessage?: string;
}

/**
 * Props for the SubscriptionStatusCard component
 *
 * Displays subscription status information in a compact card format.
 */
export type SubscriptionStatusCardProps = {
  /** Subscription status data from getSubscriptionStatusAction */
  subscriptionStatus: SubscriptionStatus;
  /** Additional CSS classes for the card container */
  className?: string;
};

/**
 * Props for the SubscriptionUpgradeButton component
 *
 * Redirects users to MercadoPago checkout to upgrade their subscription plan.
 */
export interface SubscriptionUpgradeButtonProps {
  currentPlan: AccountType;
  targetPlan: PaidPlan;
  variant?: 'default' | 'outline' | 'secondary';
  size?: 'sm' | 'default' | 'lg';
  className?: string;
  fullWidth?: boolean;
}

/** Translated texts that buildMembershipBanner puts in the plan notice of the billing history. */
export interface MembershipBannerLabels {
  statusLabel: string;
  nextBilling: string;
  /** The next billing date, already formatted; only read when the subscription has one. */
  nextBillingDate: string;
  noBilling: string;
  viewPlan: string;
}
