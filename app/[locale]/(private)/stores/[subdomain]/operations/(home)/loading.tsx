import { StoreHomeSkeleton } from '@/features/stores/components/store-home-skeleton';

/**
 * Loading state of "Mi tienda". It lives in the `(home)` route group so it only covers this
 * page and not the other pages under `operations/` (branches, employees, suppliers...).
 */
export default function StoreHomeLoading() {
  return <StoreHomeSkeleton />;
}
