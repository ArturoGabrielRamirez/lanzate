/**
 * getProfileActivitySummaryService
 *
 * The line shown in place of a missing bio is a summary of the activity feed, so it follows the same rule:
 * a viewer who may not read the activity never gets a number. Counts only; nothing is returned when there
 * is nothing to count.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

type Access = { id: string; email: string; profileIsPublic: boolean; showActivity: boolean; showLikedProducts: boolean } | null;

let access: Access;
let followStatus: 'ACCEPTED' | 'PENDING' | null;
let counts: { reviews: number; purchases: number; stores: number };
const getCounts = mock(async () => counts);

mock.module('@/features/user-profile/data', () =>
  mockBarrelExports('features/user-profile/data/index.ts', {
    getProfileActivityAccessData: mock(async () => access),
    getFollowStatusData: mock(async () => (followStatus ? { status: followStatus } : null)),
    getPublicActivityCountsData: getCounts,
  }),
);

const { getProfileActivitySummaryService } = await import('@/features/user-profile/services/get-profile-activity-summary.service');

const profile = { id: 'owner', email: 'o@x.com', profileIsPublic: true, showActivity: true, showLikedProducts: true };

describe('getProfileActivitySummaryService', () => {
  beforeEach(() => {
    access = { ...profile };
    followStatus = null;
    counts = { reviews: 3, purchases: 5, stores: 1 };
    getCounts.mockClear();
  });

  it('gives the counts to a visitor of a public profile that shows its activity', async () => {
    expect(await getProfileActivitySummaryService({ profileUserId: 'owner' })).toEqual({ reviews: 3, purchases: 5, stores: 1 });
  });

  it('gives nothing, and does not even count, when the owner hides their activity', async () => {
    access = { ...profile, showActivity: false };

    expect(await getProfileActivitySummaryService({ profileUserId: 'owner', viewerId: 'other' })).toBeNull();
    expect(getCounts).not.toHaveBeenCalled();
  });

  it('gives a private profile\'s counts only to accepted followers', async () => {
    access = { ...profile, profileIsPublic: false };

    const visitor = await getProfileActivitySummaryService({ profileUserId: 'owner' });
    followStatus = 'PENDING';
    const pending = await getProfileActivitySummaryService({ profileUserId: 'owner', viewerId: 'other' });
    followStatus = 'ACCEPTED';
    const follower = await getProfileActivitySummaryService({ profileUserId: 'owner', viewerId: 'other' });

    expect(visitor).toBeNull();
    expect(pending).toBeNull();
    expect(follower).toEqual({ reviews: 3, purchases: 5, stores: 1 });
  });

  it('gives nothing when there is nothing to count', async () => {
    counts = { reviews: 0, purchases: 0, stores: 0 };

    expect(await getProfileActivitySummaryService({ profileUserId: 'owner' })).toBeNull();
  });

  it('gives nothing for an unknown or anonymized profile', async () => {
    access = null;

    expect(await getProfileActivitySummaryService({ profileUserId: 'ghost' })).toBeNull();
  });
});
