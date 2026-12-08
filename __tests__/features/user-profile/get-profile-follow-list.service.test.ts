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
const getFollowers = mock(async (_userId: string) => [person('f1'), person('f2')]);
const getFollowing = mock(async (_userId: string) => [person('g1')]);

mock.module('@/features/user-profile/data', () =>
  mockBarrelExports('features/user-profile/data/index.ts', {
    getProfileActivityAccessData: mock(async () => access),
    getFollowStatusData: mock(async () => (followStatus ? { status: followStatus } : null)),
    getFollowersData: getFollowers,
    getFollowingData: getFollowing,
  }),
);

const { getProfileFollowListService } = await import('@/features/user-profile/services/get-profile-follow-list.service');

const profile = { id: 'owner', email: 'o@x.com', profileIsPublic: true, showActivity: true, showLikedProducts: true };

describe('getProfileFollowListService', () => {
  beforeEach(() => {
    access = { ...profile };
    followStatus = null;
    getFollowers.mockClear();
    getFollowing.mockClear();
  });

  it('gives the followers, or the following, of a public profile to anyone', async () => {
    const followers = await getProfileFollowListService({ profileUserId: 'owner', direction: 'followers' });
    const following = await getProfileFollowListService({ profileUserId: 'owner', direction: 'following' });

    expect(followers.map((p) => p.id)).toEqual(['f1', 'f2']);
    expect(following.map((p) => p.id)).toEqual(['g1']);
    expect(getFollowers).toHaveBeenCalledWith('owner');
    expect(getFollowing).toHaveBeenCalledWith('owner');
  });

  it('gives a private profile\'s lists only to its owner and its accepted followers', async () => {
    access = { ...profile, profileIsPublic: false };

    const visitor = await getProfileFollowListService({ profileUserId: 'owner', direction: 'followers' });
    followStatus = 'PENDING';
    const pending = await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'followers' });
    followStatus = 'ACCEPTED';
    const follower = await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'followers' });
    followStatus = null;
    const owner = await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'owner', direction: 'following' });

    expect(visitor).toEqual([]);
    expect(pending).toEqual([]);
    expect(follower.length).toBe(2);
    expect(owner.length).toBe(1);
  });

  it('does not even read the list for someone who may not see it', async () => {
    access = { ...profile, profileIsPublic: false };

    await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'followers' });
    await getProfileFollowListService({ profileUserId: 'owner', viewerId: 'other', direction: 'following' });

    expect(getFollowers).not.toHaveBeenCalled();
    expect(getFollowing).not.toHaveBeenCalled();
  });

  it('gives nothing for an unknown or anonymized profile', async () => {
    access = null;

    expect(await getProfileFollowListService({ profileUserId: 'ghost', direction: 'followers' })).toEqual([]);
  });
});
