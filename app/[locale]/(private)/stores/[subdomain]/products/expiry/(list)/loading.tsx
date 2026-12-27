import { ExpiryListSkeleton } from '@/features/product-expiry/components/expiry-list-skeleton';

/**
 * Same frame as the expiry page while it loads. It lives in the `(list)` group so the reports page
 * (`expiry/reports`) does not show this skeleton while it loads.
 */
export default function ProductsExpiryLoading() {
  return <ExpiryListSkeleton />;
}
