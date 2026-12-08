/**
 * getPublicActivityService
 *
 * Who may read a profile's activity is decided on the server from the viewer's session,
 * and the feed only carries the social entries (reviews, stores, purchases, follows).
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

type Access = { id: string; email: string; profileIsPublic: boolean; showActivity: boolean } | null;

let access: Access;
let followStatus: 'ACCEPTED' | 'PENDING' | null;
const getSources = mock(async () => ({
  reviews: [
    {
      id: 'r1',
      rating: 5,
      createdAt: new Date('2026-12-03T10:00:00Z'),
      product: { name: 'Mate', slug: 'mate', urlSlug: null, store: { name: 'Yerba SA', subdomain: 'yerba' } },
    },
  ],
  stores: [{ id: 's1', name: 'Mi Tienda', subdomain: 'mi-tienda', createdAt: new Date('2026-12-01T10:00:00Z') }],
  purchases: [
    {
      id: 'o1',
      createdAt: new Date('2026-12-02T09:00:00Z'),
      completedAt: new Date('2026-12-04T09:00:00Z'),
      store: { name: 'Kiosco', subdomain: 'kiosco' },
    },
  ],
  follows: [
    {
      id: 'f1',
      createdAt: new Date('2026-12-05T10:00:00Z'),
      following: { username: 'ana', displayName: 'Ana', avatarUrl: null },
    },
  ],
}));

mock.module(
  '@/features/user-profile/data',
  () =>
    mockBarrelExports('features/user-profile/data/index.ts', {
      getProfileActivityAccessData: mock(async () => access),
      getFollowStatusData: mock(async () => (followStatus ? { status: followStatus } : null)),
      getPublicActivitySourcesData: getSources,
    }),
);

const { getPublicActivityService } = await import('@/features/user-profile/services/get-public-activity.service');

const profile = { id: 'owner', email: 'o@x.com', profileIsPublic: true, showActivity: true };

describe('getPublicActivityService', () => {
  beforeEach(() => {
    access = { ...profile };
    followStatus = null;
    getSources.mockClear();
  });

  it('merges reviews, stores, purchases and follows by date, newest first', async () => {
    const feed = await getPublicActivityService({ profileUserId: 'owner', viewerId: undefined, page: 1 });

    expect(feed.entries.map((e) => e.kind)).toEqual(['follow', 'purchase', 'review', 'store_created']);
    expect(feed.hasMore).toBe(false);
  });

  it('dates a purchase by when it was completed', async () => {
    const feed = await getPublicActivityService({ profileUserId: 'owner', page: 1 });

    const purchase = feed.entries.find((e) => e.kind === 'purchase');
    expect(purchase?.createdAt).toBe('2026-12-04T09:00:00.000Z');
  });

  it('does not carry audit or store record fields', async () => {
    const feed = await getPublicActivityService({ profileUserId: 'owner', page: 1 });

    for (const entry of feed.entries) {
      expect(Object.keys(entry)).not.toContain('storeId');
      expect(Object.keys(entry)).not.toContain('metadata');
      expect(Object.keys(entry)).not.toContain('ipAddress');
      expect(Object.keys(entry)).not.toContain('details');
    }
  });

  it('gives a visitor nothing when the owner hides activity', async () => {
    access = { ...profile, showActivity: false };

    const feed = await getPublicActivityService({ profileUserId: 'owner', viewerId: 'other', page: 1 });

    expect(feed).toEqual({ entries: [], hasMore: false });
    expect(getSources).not.toHaveBeenCalled();
  });

  it('gives the owner their feed even with activity hidden', async () => {
    access = { ...profile, showActivity: false };

    const feed = await getPublicActivityService({ profileUserId: 'owner', viewerId: 'owner', page: 1 });

    expect(feed.entries.length).toBe(4);
  });

  it('gives a private profile only to accepted followers', async () => {
    access = { ...profile, profileIsPublic: false };

    const visitor = await getPublicActivityService({ profileUserId: 'owner', page: 1 });
    followStatus = 'PENDING';
    const pending = await getPublicActivityService({ profileUserId: 'owner', viewerId: 'other', page: 1 });
    followStatus = 'ACCEPTED';
    const follower = await getPublicActivityService({ profileUserId: 'owner', viewerId: 'other', page: 1 });

    expect(visitor.entries).toEqual([]);
    expect(pending.entries).toEqual([]);
    expect(follower.entries.length).toBe(4);
  });

  it('gives nothing for an unknown or anonymized profile', async () => {
    access = null;

    const feed = await getPublicActivityService({ profileUserId: 'ghost', viewerId: 'ghost', page: 1 });

    expect(feed).toEqual({ entries: [], hasMore: false });
  });
});
