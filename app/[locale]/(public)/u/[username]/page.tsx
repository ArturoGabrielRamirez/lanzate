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
import type { PendingFollowRequest } from '@/features/global/data/get-pending-follow-requests.data';
import { PrivateProfileCard } from '@/features/user-profile/components/private-profile-card';
import { ProfileStats } from '@/features/user-profile/components/profile-stats';
import { ProfileTabs } from '@/features/user-profile/components/profile-tabs';
import { UserProfileHeader } from '@/features/user-profile/components/user-profile-header';
import { getPublicProfileData } from '@/features/user-profile/data';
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
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const dbUser = await getUserBySupabaseId(data.user.id);
      viewerId = dbUser.id;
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
    <div className="self-stretch w-full">
      {/* Profile header — always rendered (banner, avatar, username, actions) */}
      <UserProfileHeader
        user={user}
        viewerFollow={viewerFollow}
        isOwner={isOwner}
        isAuthenticated={isAuthenticated}
        locale={locale}
        pendingFollowRequests={pendingFollowRequests}
      />

      {/* Content area — stats + tabs OR private card */}
      {canViewContent ? (
        <div className="container mx-auto px-4 pt-6 pb-16">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {/*
              Stats sidebar
              Mobile:  full-width row, stacked above tabs (order-1)
              Desktop: sticky left column — 1 of 4 grid columns (order-1, md:order-1)
            */}
            <div className="md:col-span-1 order-1">
              <div className="md:sticky md:top-4">
                <ProfileStats
                  userId={user.id}
                  username={user.username}
                  followerCount={user._count.followedBy}
                  followingCount={user._count.following}
                  likeCount={user._count.productLikes}
                  memberSince={user.createdAt}
                />
              </div>
            </div>

            {/*
              Tabs main area
              Mobile:  below stats (order-2)
              Desktop: 3 of 4 grid columns (order-2, md:order-2)
            */}
            <div className="md:col-span-3 order-2">
              <ProfileTabs
                userId={user.id}
                isOwner={isOwner}
                showActivity={user.showActivity}
                showLikedProducts={user.showLikedProducts}
                locale={locale}
              />
            </div>
          </div>
        </div>
      ) : (
        /* Private profile — replace stats + tabs with locked card */
        <div className="container mx-auto px-4">
          <PrivateProfileCard
            profileUserId={user.id}
            username={user.username}
            isAuthenticated={isAuthenticated}
          />
        </div>
      )}
    </div>
  );
}
