/**
 * Store Detail Component
 *
 * Displays store content tabs (products, posts, reviews).
 * The admin sidebar is now rendered in the store subdomain layout.
 *
 * Note: StoreHeader is rendered in the store layout (PrivateHeader).
 */

import { StoreComingSoon } from '@/features/stores/components/store-coming-soon';
import type { StoreDetailProps } from '@/features/stores/types';

export function StoreDetail({
  /* store, */
}: StoreDetailProps) {
  return (
    <StoreComingSoon title="Dashboard" />
  );
}
