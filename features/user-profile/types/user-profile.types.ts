import type { PendingFollowRequest } from '@/features/global/types';

import type { Prisma, User, UserFollow } from '@prisma/client';

export type { FollowStatus, UserFollow } from '@prisma/client';

const publicProfileUserArgs = {
  include: {
    _count: {
      select: {
        followedBy: { where: { status: 'ACCEPTED' as const } },
        following: { where: { status: 'ACCEPTED' as const } },
        productLikes: true,
      },
    },
  },
} as const;

export type PublicProfileUser = Prisma.UserGetPayload<typeof publicProfileUserArgs>;

export interface GetPublicProfileDataResult {
  user: PublicProfileUser;
  viewerFollow: UserFollow | null;
}

export interface FollowUserEntry {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isAnonymized: boolean;
}

export interface LikedProductEntry {
  id: string;
  createdAt: Date;
  product: {
    id: string;
    name: string;
    slug: string;
    urlSlug: string | null;
    images: Array<{ url: string }>;
    store: {
      name: string;
      subdomain: string;
    };
  };
}

export type EditProfileInput = Pick<
  User,
  | 'displayName'
  | 'profileBio'
  | 'location'
  | 'profileIsPublic'
  | 'showActivity'
  | 'showLocation'
  | 'showLikedProducts'
  | 'showComments'
>;

export interface ProfileHeaderProps {
  user: PublicProfileUser;
  viewerFollow: UserFollow | null;
  isOwner: boolean;
  isAuthenticated: boolean;
  locale: string;
}

export interface UserProfileHeaderProps extends ProfileHeaderProps {
  pendingFollowRequests: PendingFollowRequest[];
}

export interface FollowButtonProps {
  followingId: string;
  followingUsername: string;
  currentStatus: 'ACCEPTED' | 'PENDING' | null;
  followerCount: number;
}

export interface ProfileTabsProps {
  userId: string;
  isOwner: boolean;
  showActivity: boolean;
  showLikedProducts: boolean;
  locale: string;
}

export interface StatsDialogProps {
  userId: string;
  username: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface EditProfileDialogProps {
  user: Pick<
    User,
    | 'id'
    | 'displayName'
    | 'profileBio'
    | 'location'
    | 'profileIsPublic'
    | 'showActivity'
    | 'showLocation'
    | 'showLikedProducts'
    | 'showComments'
  >;
}

export interface ProfileStatsProps {
  userId: string;
  username: string;
  followerCount: number;
  followingCount: number;
  likeCount: number;
  memberSince: Date;
}

export interface ProfileStatCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  /** When set, the whole card is a button that runs this (e.g. opens a drawer). */
  onClick?: () => void;
  /** Accessible name of the button; only used together with `onClick`. */
  ariaLabel?: string;
}

export interface UserProfilePageProps {
  params: Promise<{ username: string; locale: string }>;
}

export interface ProfileActivityTabProps {
  userId: string;
  isOwner: boolean;
  showActivity: boolean;
}

export interface ProfileLikesTabProps {
  userId: string;
  isOwner: boolean;
  showLikedProducts: boolean;
}

export interface PublicProfileSettingsSectionProps {
  initialDisplayName: string | null;
  initialUsername: string;
  initialProfileBio: string | null;
  initialLocation: string | null;
  initialProfileIsPublic: boolean;
  initialShowActivity: boolean;
  initialShowLocation: boolean;
  initialShowLikedProducts: boolean;
  initialShowComments: boolean;
}

/** Boolean switches that control what a visitor sees on the public profile. */
export type PublicProfileVisibilityKey =
  | 'profileIsPublic'
  | 'showActivity'
  | 'showLocation'
  | 'showLikedProducts'
  | 'showComments';

export interface PrivacyToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export interface FollowState {
  status: 'ACCEPTED' | 'PENDING' | null;
  followerCount: number;
}

export interface PrivateProfileCardProps {
  profileUserId: string;
  username: string;
  isAuthenticated: boolean;
}
