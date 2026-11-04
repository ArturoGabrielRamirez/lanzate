import { EntityBannerSkeleton } from '@/features/global/components/entity-banner/entity-banner-skeleton';
import { STORE_HEADER_SKELETON_ACTIONS } from '@/features/stores/constants';

/** Loading state of the store header, the same band as the loaded one. */
export function StoreHeaderSkeleton() {
  return <EntityBannerSkeleton actions={STORE_HEADER_SKELETON_ACTIONS} />;
}
