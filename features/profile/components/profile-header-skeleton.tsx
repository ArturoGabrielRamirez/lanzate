import { EntityBannerSkeleton } from '@/features/global/components/entity-banner/entity-banner-skeleton';
import { PROFILE_HEADER_SKELETON_ACTIONS } from '@/features/profile/constants/profile.constants';

/** Loading state of the profile header, the same band as the loaded one. */
export function ProfileHeaderSkeleton() {
  return <EntityBannerSkeleton actions={PROFILE_HEADER_SKELETON_ACTIONS} />;
}
