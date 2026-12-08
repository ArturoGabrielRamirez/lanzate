/**
 * Get Public Activity Service
 *
 * Builds the feed of the profile's Activity tab. Who may read it is decided here, on the
 * server, from the viewer's session: the caller never says "I am the owner".
 *
 * - The owner always sees their own feed.
 * - Anyone else needs the owner to show activity AND either a public profile or an
 *   accepted follow. Otherwise the feed is empty (nothing tells whether it exists).
 * - Everyone, the owner included, sees the same social feed: reviews, stores opened,
 *   purchases and follows. Operational history lives in each store's own history.
 *
 * Pagination: each source gives its newest `page * size + 1` rows, they are merged by date
 * and the page is sliced out, so `hasMore` is exact without counting.
 *
 * @param input.profileUserId - Database ID of the profile
 * @param input.viewerId      - Database ID of the viewer, or undefined for a visitor without session
 * @param input.page          - 1-based page
 */

import { PUBLIC_ACTIVITY_PAGE_SIZE } from '@/features/user-profile/constants';
import {
  getFollowStatusData,
  getProfileActivityAccessData,
  getPublicActivitySourcesData,
} from '@/features/user-profile/data';
import type { PublicActivityEntry, PublicActivityFeed } from '@/features/user-profile/types';

const EMPTY_FEED: PublicActivityFeed = { entries: [], hasMore: false };

export async function getPublicActivityService(input: {
  profileUserId: string;
  viewerId?: string;
  page: number;
}): Promise<PublicActivityFeed> {
  const { profileUserId, viewerId } = input;
  const page = Math.max(1, Math.floor(input.page) || 1);

  const profile = await getProfileActivityAccessData(profileUserId);
  if (!profile) return EMPTY_FEED;

  const isOwner = viewerId === profile.id;
  if (!isOwner) {
    if (!profile.showActivity) return EMPTY_FEED;
    if (!profile.profileIsPublic) {
      const follow = viewerId ? await getFollowStatusData(viewerId, profile.id) : null;
      if (follow?.status !== 'ACCEPTED') return EMPTY_FEED;
    }
  }

  const size = PUBLIC_ACTIVITY_PAGE_SIZE;
  const sources = await getPublicActivitySourcesData({
    userId: profile.id,
    email: profile.email,
    take: page * size + 1,
  });

  const merged: PublicActivityEntry[] = [
    ...sources.reviews.map((r): PublicActivityEntry => ({
      id: `review-${r.id}`,
      kind: 'review',
      createdAt: r.createdAt.toISOString(),
      rating: r.rating,
      productName: r.product.name,
      storeName: r.product.store.name,
      productHref: `/s/${r.product.store.subdomain}/products/${r.product.urlSlug ?? r.product.slug}`,
    })),
    ...sources.stores.map((s): PublicActivityEntry => ({
      id: `store-${s.id}`,
      kind: 'store_created',
      createdAt: s.createdAt.toISOString(),
      storeName: s.name,
      storeSubdomain: s.subdomain,
    })),
    ...sources.purchases.map((o): PublicActivityEntry => ({
      id: `purchase-${o.id}`,
      kind: 'purchase',
      createdAt: (o.completedAt ?? o.createdAt).toISOString(),
      storeName: o.store.name,
      storeSubdomain: o.store.subdomain,
    })),
    ...sources.follows.map((f): PublicActivityEntry => ({
      id: `follow-${f.id}`,
      kind: 'follow',
      createdAt: f.createdAt.toISOString(),
      username: f.following.username,
      displayName: f.following.displayName,
      avatarUrl: f.following.avatarUrl,
    })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const start = (page - 1) * size;
  return { entries: merged.slice(start, start + size), hasMore: merged.length > start + size };
}
