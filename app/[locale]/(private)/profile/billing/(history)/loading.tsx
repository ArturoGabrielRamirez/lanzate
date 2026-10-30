import { BillingHistorySkeleton } from '@/features/billing/components/billing-history-skeleton';

/**
 * Loading state of the billing history. It lives in the `(history)` route group so it only
 * covers this page and not `my-plan`.
 */
export default function BillingHistoryLoading() {
  return <BillingHistorySkeleton />;
}
