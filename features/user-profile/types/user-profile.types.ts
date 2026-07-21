/**
 * User Profile Type Definitions
 *
 * Domain types and component prop types for the user-profile feature.
 * All component props are defined here and imported by component files —
 * never defined inline in component files.
 */

import type { Prisma, User, UserFollow } from '@prisma/client';

// ---------------------------------------------------------------------------
// Re-exports from Prisma client
// ---------------------------------------------------------------------------

export type { FollowStatus, UserFollow } from '@prisma/client';

// ---------------------------------------------------------------------------
// Prisma query args used to infer PublicProfileUser type
// ---------------------------------------------------------------------------

/**
 * Prisma include args for fetching a public profile user.
 * Counts only ACCEPTED follow relationships to avoid leaking pending/rejected
 * relationship data to non-owner viewers.
 *
 * Used as the type parameter for Prisma.UserGetPayload to derive PublicProfileUser.
 */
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

/**
 * User record with follower/following/like counts included.
 * Returned by getPublicProfileData and consumed by profile UI components.
 */
export type PublicProfileUser = Prisma.UserGetPayload<typeof publicProfileUserArgs>;

// ---------------------------------------------------------------------------
// Data return types
// ---------------------------------------------------------------------------

/**
 * Full result returned by getPublicProfileData.
 * Includes the profile user (with counts) and the viewer's current follow record.
 */
export interface GetPublicProfileDataResult {
  user: PublicProfileUser;
  /** Follow record from the current viewer to this profile's user, or null if none exists. */
  viewerFollow: UserFollow | null;
}

/**
 * Minimal user shape returned for follower and following list entries.
 */
export interface FollowUserEntry {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

/**
 * Single item in the liked products list.
 */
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

// ---------------------------------------------------------------------------
// Form input types
// ---------------------------------------------------------------------------

/**
 * Fields editable on the public profile — used by EditProfileDialog
 * and the PublicProfileSettingsSection in /profile.
 */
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

// ---------------------------------------------------------------------------
// Component prop types
// (All component prop types live here, never inline in component files)
// ---------------------------------------------------------------------------

/**
 * Props for the UserProfileHeader server/client component.
 */
export interface ProfileHeaderProps {
  user: PublicProfileUser;
  viewerFollow: UserFollow | null;
  isOwner: boolean;
  isAuthenticated: boolean;
  locale: string;
}

/**
 * Props for the FollowButton client component.
 * Drives follow/unfollow/pending-request UI states.
 */
export interface FollowButtonProps {
  followingId: string;
  followingUsername: string;
  /** Current follow status from the viewer to this profile, or null if not following. */
  currentStatus: 'ACCEPTED' | 'PENDING' | null;
  /** Current follower count displayed optimistically. */
  followerCount: number;
}

/**
 * Props for the profile content tabs component.
 */
export interface ProfileTabsProps {
  userId: string;
  isOwner: boolean;
  showActivity: boolean;
  showLikedProducts: boolean;
  locale: string;
}

/**
 * Props for the followers/following drawers.
 */
export interface StatsDrawerProps {
  userId: string;
  username: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Props for the EditProfileDialog client component.
 */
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

/**
 * Props for the stats section component.
 */
export interface ProfileStatsProps {
  userId: string;
  username: string;
  followerCount: number;
  followingCount: number;
  likeCount: number;
  memberSince: Date;
}

/**
 * Props for the public user profile page (Next.js App Router params are Promises).
 */
export interface UserProfilePageProps {
  params: Promise<{ username: string; locale: string }>;
}

/**
 * Props for the inner ProfileActivityTab component inside ProfileTabs.
 */
export interface ProfileActivityTabProps {
  userId: string;
  isOwner: boolean;
  showActivity: boolean;
}

/**
 * Props for the inner ProfileLikesTab component inside ProfileTabs.
 */
export interface ProfileLikesTabProps {
  userId: string;
  isOwner: boolean;
  showLikedProducts: boolean;
}

/**
 * Props for the PublicProfileSettingsSection client component.
 *
 * Receives all editable public profile fields as initial values.
 * The component manages local state for each field and calls
 * updatePublicProfileAction / updateUsernameAction on submit.
 */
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
