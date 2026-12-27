/**
 * getProfileFollowListService
 *
 * The followers and following lists follow the profile's own privacy, decided on the server from the
 * viewer's session: the owner always, anyone else needs a public profile or an accepted follow.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

type Access = { id: string; email: string; profileIsPublic: boolean; showActivity: boolean; showLikedProducts: boolean } | null;

let access: Access;
let followStatus: 'ACCEPTED' | 'PENDING' | null;

const person = (id: string) => ({ id, username: id, displayName: null, avatarUrl: null, isAnonymized: false });
let rows: ReturnType<typeof person>[];
let total: number;
const getFollowList = mock(async (_userId: string, _page: { direction: string; skip: number; take: number }) => ({ rows, total }));

const FIRST = { page: 1, limit: 20 };

mock.module('@/features/user-profile/data', () =>
  mockBarrelExports('features/user-profile/data/index.ts', {
    getProfileActivityAccessData: mock(async () => access),
    getFollowStatusData: mock(async () => (followStatus ? { status: followStatus } : null)),
    getFollowListData: getFollowList,
  }),
);

const { getProfileFollowListService } = await import('@/features/user-profile/services/get-profile-follow-list.service');

const profile = { id: 'owner', email: 'o@x.com', profileIsPublic: true, showActivity: true, showLikedProducts: true };

describe('getProfileFollowListService', () => {
  beforeEach(() => {
    access = { ...profile };
    followStatus = null;
    rows = [person('f1'), person('f2')];
    total = 2;
    getFollowList.mockClear();
  });

  it('gives a page of the followers, or of the following, of a public profile to anyone', async () => {
    const followers = await getProfileFollowListService({ profileUserId: 'owner', direction: 'followers', ...FIRST });
    const following = await getProfileFollowListService({ profileUserId: 'owner', direction: 'following', ...FIRST });

    expect(followers.entries.map((p) => p.id)).toEqual(['f1', 'f2']);
    expect(followers).toMatchObject({ hasMore: false, total: 2 });
    expect(following.entries.length).toBe(2);
    expect(getFollowList.mock.calls[0][1]).toEqual({ direction: 'followers', skip: 0, take: 20 });
    expect(getFollowList.mock.calls[1][1]).toEqual({ direction: 'following', skip: 0, take: 20 });
  });

  it('says there is a next page when the data layer brought one row more than asked, and drops that row', async () => {
    rows = [person('a'), person('b'), person('c')];
    total = 9;

    const list = await getProfileFollowListService({ profileUserId: 'owner', direction: 'followers', page: 1, limit: 2 });

    expect(list.entries.map((p) => p.id)).toEqual(['a', 'b']);
    expect(list.hasMore).toBe(true);
    expect(list.total).toBe(9);
  });

  it('asks the data layer to skip the earlier pages, and has no next page on the last one', async () => {
    rows = [person('z')];
    total = 21;

    const list = await getProfileFollowListService({ profileUserId: 'owner', direction: 'followers', page: 2, limit: 20 });

    expect(list.hasMore).toBe(false);
    expect(getFollowList.mock.calls[0][1]).toEqual({ direction: 'followers', skip: 20, take: 20 });
  });

  it('gives a private profile\'s lists only to its owner and its accepted followers', async () => {
    access = { ...profile, profileIsPublic: false };

    const visitor = await getProfileFollowListService({ profileUserId: 'owner', direction: 'followers', ...FIRST });
    followStatus = 'PENDING';
    const pending = await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'followers', ...FIRST });
    followStatus = 'ACCEPTED';
    const follower = await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'followers', ...FIRST });
    followStatus = null;
    const owner = await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'owner', direction: 'following', ...FIRST });

    expect(visitor).toEqual({ entries: [], hasMore: false, total: 0 });
    expect(pending.entries).toEqual([]);
    expect(follower.entries.length).toBe(2);
    expect(owner.entries.length).toBe(2);
  });

  it('does not even read the list for someone who may not see it', async () => {
    access = { ...profile, profileIsPublic: false };

    await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'followers', ...FIRST });
    await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'following', ...FIRST });

    expect(getFollowList).not.toHaveBeenCalled();
  });

  it('gives nothing for an unknown or anonymized profile', async () => {
    access = null;

    expect(await getProfileFollowListService({ profileUserId: 'ghost', direction: 'followers', ...FIRST })).toEqual({
      entries: [],
      hasMore: false,
      total: 0,
    });
  });
});
