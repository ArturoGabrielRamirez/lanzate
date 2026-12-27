import { Activity, Globe, Heart, MapPin, MessageSquare } from 'lucide-react';

import type { PublicProfileVisibilityKey } from '@/features/user-profile/types/user-profile.types';

import type { ReactNode } from 'react';

/** Visibility switches of the public profile, in the order they are drawn. `labelKey` and `descriptionKey` are next-intl keys under `auth.profile.publicSection`. */
export const PUBLIC_PROFILE_VISIBILITY_ROWS: ReadonlyArray<{
  key: PublicProfileVisibilityKey;
  icon: ReactNode;
  labelKey: string;
  descriptionKey: string;
}> = [
  { key: 'profileIsPublic', icon: <Globe />, labelKey: 'profilePublicLabel', descriptionKey: 'profilePublicDescription' },
  { key: 'showActivity', icon: <Activity />, labelKey: 'showActivityLabel', descriptionKey: 'showActivityDescription' },
  { key: 'showLocation', icon: <MapPin />, labelKey: 'showLocationLabel', descriptionKey: 'showLocationDescription' },
  { key: 'showLikedProducts', icon: <Heart />, labelKey: 'showLikedProductsLabel', descriptionKey: 'showLikedProductsDescription' },
  { key: 'showComments', icon: <MessageSquare />, labelKey: 'showCommentsLabel', descriptionKey: 'showCommentsDescription' },
];
