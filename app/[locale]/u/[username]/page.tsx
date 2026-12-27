/**
 * User Public Profile Page
 *
 * Server Component — publicly accessible, no auth required to view.
 *
 * Architecture:
 * - Auth is resolved server-side in a try/catch; defaults to unauthenticated
 *   on error to prevent cascade failures on a public page.
 * - A single getPublicProfileData call retrieves user + viewer follow record.
 * - Non-existent username → notFound() → renders not-found.tsx in this segment.
 * - Viewer roles are derived from the fetched data (no client-side auth calls).
 *
 * Layout (responsive):
 * - Mobile:  header → stats stacked → tabs
 * - Desktop: header → [stats sidebar (1/4) | tabs main (3/4)]
 *
 * Route: /[locale]/u/[username]
 * Route group: (public) — shares LandingHeader/LandingFooter shell
 */

import { notFound } from 'next/navigation';

import { getUserBySupabaseId } from '@/features/auth/data';
import { getPendingFollowRequestsData } from '@/features/global/data/get-pending-follow-requests.data';
import type { PendingFollowRequest } from '@/features/global/types/follow-request.types';
import { PrivateProfileCard } from '@/features/user-profile/components/private-profile-card';
import { ProfileStats } from '@/features/user-profile/components/profile-stats';
import { ProfileTabs } from '@/features/user-profile/components/profile-tabs';
import { UserProfileHeader } from '@/features/user-profile/components/user-profile-header';
import { ProfileLikesDialogProvider } from '@/features/user-profile/context/likes-dialog-context';
import { getPublicProfileData } from '@/features/user-profile/data';
import { getProfileActivitySummaryService } from '@/features/user-profile/services';
import type { UserProfilePageProps } from '@/features/user-profile/types';
import { createClient } from '@/lib/supabase/server';

import type { Metadata } from 'next';

// ---------------------------------------------------------------------------
// generateMetadata
//
// title:       {displayName ?? username} (@{username})
// description: profileBio
// openGraph.images: [{ url: avatarUrl }] when avatarUrl is set
// ---------------------------------------------------------------------------

export async function generateMetadata({ params }: UserProfilePageProps): Promise<Metadata> {
  const { username } = await params;

  let result: Awaited<ReturnType<typeof getPublicProfileData>> = null;
  try {
    result = await getPublicProfileData(username);
  } catch {
    // DB unreachable or unexpected error — return minimal metadata
  }

  if (!result) {
    return {
      title: 'Usuario no encontrado',
      robots: { index: false, follow: false },
    };
  }

  const { user } = result;
  const displayName = user.displayName ?? user.username;

  return {
    title: `${displayName} (@${username})`,
    description: user.profileBio ?? undefined,
    openGraph: {
      title: `${displayName} (@${username})`,
      description: user.profileBio ?? undefined,
      ...(user.avatarUrl && {
        images: [{ url: user.avatarUrl }],
      }),
    },
  };
}

// ---------------------------------------------------------------------------
// UserPublicProfilePage
// ---------------------------------------------------------------------------

export default async function UserPublicProfilePage({ params }: UserProfilePageProps) {
  const { username, locale } = await params;

  // ── Resolve viewer DB user ID (fail-safe — public page) ──────────────────
  let viewerId: string | undefined = undefined;
  let viewerEmail: string | undefined = undefined;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const dbUser = await getUserBySupabaseId(data.user.id);
      viewerId = dbUser.id;
      viewerEmail = dbUser.email;
    }
  } catch {
    // Non-fatal: default to unauthenticated state so the public page still loads
  }

  // ── Fetch public profile data (single query) ──────────────────────────────
  let result: Awaited<ReturnType<typeof getPublicProfileData>> = null;
  try {
    result = await getPublicProfileData(username, viewerId);
  } catch {
    // DB unreachable or unexpected error — treat as not found
    notFound();
  }

  if (!result) {
    notFound();
  }

  const { user, viewerFollow } = result;

  // ── Derive viewer roles ───────────────────────────────────────────────────
  const isOwner = viewerId === user.id;
  const isAuthenticated = viewerId !== undefined;
  const isAcceptedFollower = viewerFollow?.status === 'ACCEPTED';
  const canViewContent = isOwner || user.profileIsPublic || isAcceptedFollower;

  // ── What the first card says when the person wrote no description ─────────
  // The owner is invited to write one; a visitor gets a count of the activity they are allowed to see
  const activitySummary =
    !user.profileBio && !isOwner
      ? await getProfileActivitySummaryService({ profileUserId: user.id, viewerId }).catch(() => null)
      : null;

  // ── Fetch pending follow requests (owner only) ────────────────────────────
  let pendingFollowRequests: PendingFollowRequest[] = [];
  if (isOwner) {
    try {
      pendingFollowRequests = await getPendingFollowRequestsData(user.id);
    } catch {
      // Non-fatal: notification bell still renders with an empty list
    }
  }

  return (
    <div className="flex w-full flex-col self-stretch">
      {/* Profile header — always rendered (banner, avatar, username, actions) */}
      <UserProfileHeader
        user={user}
        viewerFollow={viewerFollow}
        isOwner={isOwner}
        isAuthenticated={isAuthenticated}
        pendingFollowRequests={pendingFollowRequests}
        ownerEmail={isOwner ? viewerEmail : undefined}
      />

      {/* Body between the same vertical rules as the header and the banner, down to the footer */}
      <div className="container mx-auto flex-1 border-x border-border bg-card px-4 pt-6 pb-16">
        {canViewContent ? (
          <ProfileLikesDialogProvider userId={user.id}>
          <div className="flex flex-col gap-6">
            <ProfileStats
              userId={user.id}
              username={user.username}
              followerCount={user._count.followedBy}
              followingCount={user._count.following}
              likeCount={user._count.productLikes + user._count.storeLikes}
              memberSince={user.createdAt}
              bio={user.profileBio}
              canViewLikes={isOwner || user.showLikedProducts}
              owner={
                isOwner
                  ? {
                      id: user.id,
                      displayName: user.displayName,
                      profileBio: user.profileBio,
                      location: user.location,
                      profileIsPublic: user.profileIsPublic,
                      showActivity: user.showActivity,
                      showLocation: user.showLocation,
                      showLikedProducts: user.showLikedProducts,
                      showComments: user.showComments,
                    }
                  : undefined
              }
              activitySummary={activitySummary}
            />
            <ProfileTabs
              userId={user.id}
              isOwner={isOwner}
              showActivity={user.showActivity}
              showLikedProducts={user.showLikedProducts}
              locale={locale}
            />
          </div>
          </ProfileLikesDialogProvider>
        ) : (
          /* Private profile — replace stats + tabs with locked card */
          <PrivateProfileCard
            profileUserId={user.id}
            username={user.username}
            isAuthenticated={isAuthenticated}
          />
        )}
      </div>
    </div>
  );
}
