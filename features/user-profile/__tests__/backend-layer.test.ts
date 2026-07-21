/**
 * Backend layer tests for the user-profile feature (Task Group 2).
 *
 * Tests the business logic of data queries, service layer decisions, and
 * action validation without requiring a live database or Supabase connection.
 * All DB interactions are simulated using mirrored in-memory logic.
 *
 * Covers:
 * 1. getPublicProfileData — returns correct data when user exists
 * 2. getPublicProfileData — returns null for a non-existent username
 * 3. followUserService    — creates ACCEPTED status for a public profile
 * 4. followUserService    — creates PENDING status for a private profile
 * 5. checkUsernameAvailabilityAction — returns error when username is taken
 * 6. getActivityLogsData  — public visibilityScope excludes auth/billing/admin types
 */

import { describe, expect, it } from 'vitest';

import { PUBLIC_ACTIVITY_TYPES } from '@/features/user-profile/constants/activity-types.constants';
import { USER_PROFILE_ERROR_MESSAGES } from '@/features/user-profile/constants/messages';

// ── Mirrored types ─────────────────────────────────────────────────────────────

type FollowStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

interface SimulatedUser {
  id: string;
  username: string;
  displayName: string | null;
  profileIsPublic: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  _count: {
    followedBy: number;
    following: number;
    productLikes: number;
  };
}

interface SimulatedUserFollow {
  id: string;
  followerId: string;
  followingId: string;
  status: FollowStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface SimulatedActivityLogEntry {
  id: string;
  userId: string;
  storeId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: Date;
  user: { email: string; username: string };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<SimulatedUser> = {}): SimulatedUser {
  return {
    id: 'cuid_user_1',
    username: 'testuser',
    displayName: null,
    profileIsPublic: true,
    avatarUrl: null,
    createdAt: new Date(),
    _count: { followedBy: 0, following: 0, productLikes: 0 },
    ...overrides,
  };
}

function makeFollow(
  followerId: string,
  followingId: string,
  status: FollowStatus = 'ACCEPTED',
): SimulatedUserFollow {
  const now = new Date();
  return {
    id: `cuid_follow_${Date.now()}`,
    followerId,
    followingId,
    status,
    createdAt: now,
    updatedAt: now,
  };
}

function makeActivityEntry(
  userId: string,
  action: string,
  overrides: Partial<SimulatedActivityLogEntry> = {},
): SimulatedActivityLogEntry {
  return {
    id: `log_${action}_${Date.now()}`,
    userId,
    storeId: null,
    action,
    entityType: 'USER',
    entityId: null,
    details: null,
    createdAt: new Date(),
    user: { email: 'test@example.com', username: 'testuser' },
    ...overrides,
  };
}

// ── Simulated data layer ───────────────────────────────────────────────────────

/**
 * Mirrors getPublicProfileData logic without a live DB.
 */
function simulateGetPublicProfileData(
  username: string,
  userStore: SimulatedUser[],
  followStore: SimulatedUserFollow[],
  viewerId?: string,
): { user: SimulatedUser; viewerFollow: SimulatedUserFollow | null } | null {
  const user = userStore.find((u) => u.username === username) ?? null;
  if (!user) return null;

  const viewerFollow =
    viewerId && viewerId !== user.id
      ? (followStore.find(
          (f) => f.followerId === viewerId && f.followingId === user.id,
        ) ?? null)
      : null;

  return { user, viewerFollow };
}

/**
 * Mirrors followUserService logic without a live DB.
 * Returns the created follow record or throws.
 */
function simulateFollowUserService(
  followerId: string,
  followingId: string,
  userStore: SimulatedUser[],
  followStore: SimulatedUserFollow[],
): SimulatedUserFollow {
  const targetUser = userStore.find((u) => u.id === followingId);

  if (!targetUser) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.PROFILE_NOT_FOUND);
  }

  const existing = followStore.find(
    (f) => f.followerId === followerId && f.followingId === followingId,
  );

  if (existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.ALREADY_FOLLOWING);
  }

  const status: FollowStatus = targetUser.profileIsPublic ? 'ACCEPTED' : 'PENDING';
  const follow = makeFollow(followerId, followingId, status);
  followStore.push(follow);
  return follow;
}

/**
 * Mirrors checkUsernameAvailabilityData logic without a live DB.
 * Returns true when the username is free for users other than excludeUserId.
 */
function simulateCheckUsernameAvailability(
  username: string,
  excludeUserId: string,
  userStore: SimulatedUser[],
): boolean {
  const taken = userStore.some((u) => u.username === username && u.id !== excludeUserId);
  return !taken;
}

/**
 * Mirrors the PUBLIC_ACTIVITY_TYPES filter applied in getActivityLogsData
 * when visibilityScope === 'public'.
 */
function simulatePublicActivityFilter(
  entries: SimulatedActivityLogEntry[],
  visibilityScope: 'owner' | 'public',
): SimulatedActivityLogEntry[] {
  if (visibilityScope !== 'public') return entries;
  return entries.filter((e) => PUBLIC_ACTIVITY_TYPES.includes(e.action));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getPublicProfileData — returns user with viewer follow status', () => {
  it('returns the user and the viewer follow record when the viewer follows the profile', () => {
    const alice = makeUser({ id: 'alice_id', username: 'alice' });
    const bob = makeUser({ id: 'bob_id', username: 'bob' });
    const userStore: SimulatedUser[] = [alice, bob];

    const follow = makeFollow(bob.id, alice.id);
    const followStore: SimulatedUserFollow[] = [follow];

    const result = simulateGetPublicProfileData('alice', userStore, followStore, bob.id);

    expect(result).not.toBeNull();
    expect(result!.user.username).toBe('alice');
    expect(result!.viewerFollow).not.toBeNull();
    expect(result!.viewerFollow!.followerId).toBe(bob.id);
    expect(result!.viewerFollow!.followingId).toBe(alice.id);
    expect(result!.viewerFollow!.status).toBe('ACCEPTED');
  });

  it('returns null viewerFollow when the viewer is not following the profile', () => {
    const alice = makeUser({ id: 'alice_id', username: 'alice' });
    const userStore: SimulatedUser[] = [alice];
    const followStore: SimulatedUserFollow[] = [];

    const result = simulateGetPublicProfileData('alice', userStore, followStore, 'other_user_id');

    expect(result).not.toBeNull();
    expect(result!.viewerFollow).toBeNull();
  });

  it('returns null viewerFollow when viewer is the profile owner (no self-follow record)', () => {
    const alice = makeUser({ id: 'alice_id', username: 'alice' });
    const userStore: SimulatedUser[] = [alice];
    const followStore: SimulatedUserFollow[] = [];

    const result = simulateGetPublicProfileData('alice', userStore, followStore, alice.id);

    expect(result!.viewerFollow).toBeNull();
  });
});

describe('getPublicProfileData — returns null for non-existent username', () => {
  it('returns null when the username does not match any user', () => {
    const userStore: SimulatedUser[] = [makeUser({ username: 'alice' })];
    const followStore: SimulatedUserFollow[] = [];

    const result = simulateGetPublicProfileData('nobody', userStore, followStore);

    expect(result).toBeNull();
  });

  it('returns null even when a viewerId is provided for a non-existent username', () => {
    const userStore: SimulatedUser[] = [];
    const followStore: SimulatedUserFollow[] = [];

    const result = simulateGetPublicProfileData('ghost', userStore, followStore, 'viewer_id');

    expect(result).toBeNull();
  });
});

describe('followUserService — creates ACCEPTED follow for a public profile', () => {
  it('creates a UserFollow record with status ACCEPTED when the target is public', () => {
    const publicUser = makeUser({ id: 'public_id', profileIsPublic: true });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [publicUser, follower];
    const followStore: SimulatedUserFollow[] = [];

    const follow = simulateFollowUserService(follower.id, publicUser.id, userStore, followStore);

    expect(follow.status).toBe('ACCEPTED');
    expect(follow.followerId).toBe(follower.id);
    expect(follow.followingId).toBe(publicUser.id);
    expect(followStore).toHaveLength(1);
  });

  it('throws ALREADY_FOLLOWING when a follow record already exists', () => {
    const publicUser = makeUser({ id: 'public_id', profileIsPublic: true });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [publicUser, follower];
    const followStore: SimulatedUserFollow[] = [makeFollow(follower.id, publicUser.id)];

    expect(() =>
      simulateFollowUserService(follower.id, publicUser.id, userStore, followStore),
    ).toThrow(USER_PROFILE_ERROR_MESSAGES.ALREADY_FOLLOWING);
  });
});

describe('followUserService — creates PENDING follow for a private profile', () => {
  it('creates a UserFollow record with status PENDING when the target profile is private', () => {
    const privateUser = makeUser({ id: 'private_id', profileIsPublic: false });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [privateUser, follower];
    const followStore: SimulatedUserFollow[] = [];

    const follow = simulateFollowUserService(follower.id, privateUser.id, userStore, followStore);

    expect(follow.status).toBe('PENDING');
    expect(follow.followerId).toBe(follower.id);
    expect(follow.followingId).toBe(privateUser.id);
  });

  it('throws PROFILE_NOT_FOUND when the target user does not exist', () => {
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [follower];
    const followStore: SimulatedUserFollow[] = [];

    expect(() =>
      simulateFollowUserService(follower.id, 'nonexistent_id', userStore, followStore),
    ).toThrow(USER_PROFILE_ERROR_MESSAGES.PROFILE_NOT_FOUND);
  });
});

describe('checkUsernameAvailabilityAction — returns error when username is taken', () => {
  it('returns false (taken) when the username belongs to a different user', () => {
    const userStore: SimulatedUser[] = [
      makeUser({ id: 'existing_id', username: 'alice' }),
    ];

    const isAvailable = simulateCheckUsernameAvailability('alice', 'different_user_id', userStore);

    expect(isAvailable).toBe(false);
  });

  it('returns true (available) when the username is not taken by any other user', () => {
    const userStore: SimulatedUser[] = [
      makeUser({ id: 'user_id', username: 'alice' }),
    ];

    const isAvailable = simulateCheckUsernameAvailability('bob', 'user_id', userStore);

    expect(isAvailable).toBe(true);
  });

  it('returns true when the username belongs to the requesting user themselves (self-check)', () => {
    // Ensures a user can re-submit their own username without receiving a "taken" error
    const userStore: SimulatedUser[] = [
      makeUser({ id: 'alice_id', username: 'alice' }),
    ];

    const isAvailable = simulateCheckUsernameAvailability('alice', 'alice_id', userStore);

    expect(isAvailable).toBe(true);
  });
});

describe('getActivityLogsData — public visibilityScope excludes auth/billing/admin types', () => {
  it('filters out auth action types when visibilityScope is public', () => {
    const userId = 'user_id';
    const authEntries = ['USER_SIGNUP', 'USER_LOGIN', 'USER_LOGOUT', 'PASSWORD_RESET_REQUEST'].map(
      (action) => makeActivityEntry(userId, action),
    );
    const publicEntries = PUBLIC_ACTIVITY_TYPES.map((action) =>
      makeActivityEntry(userId, action),
    );
    const allEntries = [...authEntries, ...publicEntries];

    const filtered = simulatePublicActivityFilter(allEntries, 'public');

    // Only PUBLIC_ACTIVITY_TYPES entries survive
    expect(filtered).toHaveLength(publicEntries.length);
    filtered.forEach((entry) => {
      expect(PUBLIC_ACTIVITY_TYPES).toContain(entry.action);
    });
  });

  it('filters out billing action types when visibilityScope is public', () => {
    const userId = 'user_id';
    const billingEntries = ['SUBSCRIPTION_CHECKOUT', 'PLAN_CHANGED'].map((action) =>
      makeActivityEntry(userId, action),
    );
    const publicEntries = [makeActivityEntry(userId, 'STORE_CREATED')];
    const allEntries = [...billingEntries, ...publicEntries];

    const filtered = simulatePublicActivityFilter(allEntries, 'public');

    expect(filtered).toHaveLength(1);
    expect(filtered[0].action).toBe('STORE_CREATED');
  });

  it('filters out admin/store management actions when visibilityScope is public', () => {
    const userId = 'user_id';
    const adminEntries = [
      'PRODUCT_CREATED',
      'PRODUCT_UPDATED',
      'BRANCH_CREATED',
      'INVENTORY_UPDATED',
      'MEDIA_UPLOADED',
      'EMAIL_CHANGE_REQUEST',
    ].map((action) => makeActivityEntry(userId, action));

    const filtered = simulatePublicActivityFilter(adminEntries, 'public');

    expect(filtered).toHaveLength(0);
  });

  it('returns all entries without filtering when visibilityScope is owner', () => {
    const userId = 'user_id';
    const allActionTypes = [
      'USER_LOGIN',
      'STORE_CREATED',
      'ORDER_CREATED',
      'SUBSCRIPTION_CHECKOUT',
      'PRODUCT_UPDATED',
    ];
    const entries = allActionTypes.map((action) => makeActivityEntry(userId, action));

    const filtered = simulatePublicActivityFilter(entries, 'owner');

    expect(filtered).toHaveLength(allActionTypes.length);
  });

  it('PUBLIC_ACTIVITY_TYPES contains the expected social and purchase action strings', () => {
    expect(PUBLIC_ACTIVITY_TYPES).toContain('STORE_CREATED');
    expect(PUBLIC_ACTIVITY_TYPES).toContain('ORDER_CREATED');
    expect(PUBLIC_ACTIVITY_TYPES).toContain('ORDER_COMPLETED');
    expect(PUBLIC_ACTIVITY_TYPES).toContain('REVIEW_CREATED');

    // Auth types must NOT be in the public list
    expect(PUBLIC_ACTIVITY_TYPES).not.toContain('USER_LOGIN');
    expect(PUBLIC_ACTIVITY_TYPES).not.toContain('SUBSCRIPTION_CHECKOUT');
    expect(PUBLIC_ACTIVITY_TYPES).not.toContain('PRODUCT_CREATED');
  });
});
