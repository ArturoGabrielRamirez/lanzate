import type { PendingFollowRequest } from '@/features/global/types';
import type { publicProfileUserSelect } from '@/features/user-profile/constants/public-profile.constants';

import type { Prisma, User, UserFollow } from '@prisma/client';

export type { FollowStatus, UserFollow } from '@prisma/client';

/** What a public profile page knows about a user: only fields every visitor may see (see publicProfileUserSelect). */
export type PublicProfileUser = Prisma.UserGetPayload<{ select: typeof publicProfileUserSelect }>;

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
}

export interface UserProfileHeaderProps extends ProfileHeaderProps {
  /** The owner's own email, for the image dialogs (the profile user itself carries no email); only for the owner */
  ownerEmail?: string;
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

/** One page of a followers or following list, and how many people there are in all. */
export interface FollowListPage {
  entries: FollowUserEntry[];
  hasMore: boolean;
  total: number;
}

export type FollowListDirection = 'followers' | 'following';

export interface FollowListDialogProps extends StatsDialogProps {
  direction: FollowListDirection;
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
  /** What opens the dialog; the default is the pencil icon button */
  trigger?: React.ReactNode;
}

export interface ProfileStatsProps {
  userId: string;
  username: string;
  followerCount: number;
  followingCount: number;
  likeCount: number;
  memberSince: Date;
  /** Shown in quotes inside the "Member since" card */
  bio: string | null;
  /** The likes card opens the likes dialog (false when the owner hides their likes from this viewer) */
  canViewLikes: boolean;
  owner?: EditProfileDialogProps['user'];
  activitySummary?: ProfileActivitySummary | null;
}

/** How many of each thing the public activity shows a person has (see getProfileActivitySummaryService) */
export interface ProfileActivitySummary {
  reviews: number;
  purchases: number;
  stores: number;
}

export interface ProfileMemberCardProps {
  label: string;
  /** Already formatted date */
  since: string;
  bio: string | null;
  /** The owner looking at their own profile: with no bio the card invites them to write one */
  owner?: EditProfileDialogProps['user'];
  /** What a visitor sees in place of a missing bio; null when there is nothing to say or they may not see it */
  activitySummary?: ProfileActivitySummary | null;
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

// ---------------------------------------------------------------------------
// Public activity feed (profile Activity tab)
// ---------------------------------------------------------------------------

interface PublicActivityBase {
  id: string;
  /** ISO date of the event */
  createdAt: string;
}

/** One thing a visitor may see in someone's public activity. No ids of store records, no audit data. */
export type PublicActivityEntry =
  | (PublicActivityBase & {
      kind: 'review';
      rating: number;
      productName: string;
      storeName: string;
      /** Public product page (`/s/...`) */
      productHref: string;
    })
  | (PublicActivityBase & { kind: 'store_created'; storeName: string; storeSubdomain: string })
  | (PublicActivityBase & { kind: 'purchase'; storeName: string; storeSubdomain: string })
  | (PublicActivityBase & {
      kind: 'follow';
      username: string;
      displayName: string | null;
      avatarUrl: string | null;
    });

export interface PublicActivityFeed {
  entries: PublicActivityEntry[];
  hasMore: boolean;
}

/** What each source of the feed returns before they are merged by date. */
export interface PublicActivitySources {
  reviews: Array<{
    id: string;
    rating: number;
    createdAt: Date;
    product: { name: string; slug: string; urlSlug: string | null; store: { name: string; subdomain: string } };
  }>;
  stores: Array<{ id: string; name: string; subdomain: string; createdAt: Date }>;
  purchases: Array<{ id: string; createdAt: Date; completedAt: Date | null; store: { name: string; subdomain: string } }>;
  follows: Array<{
    id: string;
    createdAt: Date;
    following: { username: string; displayName: string | null; avatarUrl: string | null };
  }>;
}

export interface ProfileActivityItemProps {
  entry: PublicActivityEntry;
}

// ---------------------------------------------------------------------------
// Public liked items (profile Likes tab)
// ---------------------------------------------------------------------------

/** A liked variant, as a visitor may see it. `href` is null when it is no longer public. */
export interface PublicLikedVariant {
  id: string;
  createdAt: string;
  productName: string;
  /** "Azul / S", or null for a product with a single variant */
  variantLabel: string | null;
  imageUrl: string | null;
  storeName: string;
  href: string | null;
}

/** A liked store, as a visitor may see it. `href` is null when it is closed or paused. */
export interface PublicLikedStore {
  id: string;
  createdAt: string;
  storeName: string;
  logoUrl: string | null;
  href: string | null;
}

/** One page of liked items of one kind, and how many there are in all. */
export interface PublicLikedPage<T> {
  entries: T[];
  hasMore: boolean;
  total: number;
}

/** Which liked items to read: variants, stores, or both ("all", for the first load). */
export type PublicLikedKind = 'variants' | 'stores' | 'all';

export interface PublicLikedItems {
  variants: PublicLikedPage<PublicLikedVariant>;
  stores: PublicLikedPage<PublicLikedStore>;
}

/** Variants or stores: the two sections of the likes dialog. */
export type PublicLikedSection = Exclude<PublicLikedKind, 'all'>;

export interface LikesDialogProps {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The section the dialog opens on */
  initialSection: PublicLikedSection;
}

export interface ProfileLikedVariantCardProps {
  item: PublicLikedVariant;
}

export interface ProfileLikedStoreCardProps {
  item: PublicLikedStore;
}

export interface ProfileLikesDialogProviderProps {
  userId: string;
  children: React.ReactNode;
}

export interface ProfileLikesDialogContextValue {
  /** Opens the likes dialog on the products or on the stores */
  openLikes: (section: PublicLikedSection) => void;
}
