/**
 * Workflow Integration Tests (Task Group 6).
 *
 * Strategic tests covering end-to-end user workflows and integration points
 * between the follow system, notification bell, tab visibility, and settings
 * update flow. All logic is exercised through mirrored pure functions —
 * no DOM rendering, no live database, no Next.js server context required.
 *
 * Gaps filled (in order):
 * 1. Follow → Unfollow complete round-trip on a public profile
 * 2. Follower count increments after follow and decrements after unfollow
 * 3. Private profile follow → PENDING record → NotificationBell receives it
 * 4. Private profile: PENDING → accept → canViewContent flips to true
 * 5. Private profile: PENDING → reject → record deleted, canViewContent stays false
 * 6. showActivity = false, non-owner → Activity tab shows placeholder
 * 7. showLikedProducts = false, non-owner → Likes tab shows placeholder
 * 8. Owner sees all tab content even when showActivity / showLikedProducts = false
 * 9. Username change: availability check passes → update flow is unblocked
 * 10. NotificationBell pending count reaches 0 after all requests are accepted
 */

import { describe, expect, it } from 'vitest';

import { USER_PROFILE_ERROR_MESSAGES } from '@/features/user-profile/constants/messages';

// ── Mirrored types ─────────────────────────────────────────────────────────────

type FollowStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

interface SimulatedUser {
  id: string;
  username: string;
  displayName: string | null;
  profileIsPublic: boolean;
  showActivity: boolean;
  showLikedProducts: boolean;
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
  follower?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

// ── Factory helpers ───────────────────────────────────────────────────────────

function makeUser(overrides: Partial<SimulatedUser> = {}): SimulatedUser {
  return {
    id: 'cuid_user_1',
    username: 'testuser',
    displayName: null,
    profileIsPublic: true,
    showActivity: true,
    showLikedProducts: true,
    avatarUrl: null,
    createdAt: new Date('2024-01-01'),
    _count: { followedBy: 0, following: 0, productLikes: 0 },
    ...overrides,
  };
}

function makeFollow(
  id: string,
  followerId: string,
  followingId: string,
  status: FollowStatus = 'ACCEPTED',
): SimulatedUserFollow {
  const now = new Date();
  return {
    id,
    followerId,
    followingId,
    status,
    createdAt: now,
    updatedAt: now,
    follower: {
      id: followerId,
      username: `user_${followerId}`,
      avatarUrl: null,
    },
  };
}

// ── Simulated logic (mirrors real service / data / component functions) ────────

/**
 * Mirrors followUserService: determines status from profileIsPublic,
 * inserts record, and increments the target user's _count.followedBy
 * (simulating what the DB count query would return after insertion).
 */
function simulateFollow(
  followerId: string,
  followingId: string,
  userStore: SimulatedUser[],
  followStore: SimulatedUserFollow[],
): SimulatedUserFollow {
  const target = userStore.find((u) => u.id === followingId);

  if (!target) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.PROFILE_NOT_FOUND);
  }

  const existing = followStore.find(
    (f) => f.followerId === followerId && f.followingId === followingId,
  );

  if (existing) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.ALREADY_FOLLOWING);
  }

  const status: FollowStatus = target.profileIsPublic ? 'ACCEPTED' : 'PENDING';
  const record = makeFollow(`follow_${Date.now()}`, followerId, followingId, status);
  followStore.push(record);

  // Simulate the DB _count update that getPublicProfileData returns
  if (status === 'ACCEPTED') {
    target._count.followedBy += 1;
  }

  return record;
}

/**
 * Mirrors unfollowUserService: removes the follow record and decrements count.
 */
function simulateUnfollow(
  followerId: string,
  followingId: string,
  userStore: SimulatedUser[],
  followStore: SimulatedUserFollow[],
): void {
  const index = followStore.findIndex(
    (f) => f.followerId === followerId && f.followingId === followingId,
  );

  if (index === -1) {
    throw new Error(USER_PROFILE_ERROR_MESSAGES.NOT_FOLLOWING);
  }

  const [removed] = followStore.splice(index, 1);
  const target = userStore.find((u) => u.id === followingId);

  if (target && removed.status === 'ACCEPTED') {
    target._count.followedBy -= 1;
  }
}

/**
 * Mirrors getPendingFollowRequestsData: returns PENDING follows targeting userId.
 */
function simulateGetPendingRequests(
  userId: string,
  followStore: SimulatedUserFollow[],
): SimulatedUserFollow[] {
  return followStore.filter((f) => f.followingId === userId && f.status === 'PENDING');
}

/**
 * Mirrors acceptFollowRequestAction: updates status to ACCEPTED and increments
 * the profile owner's _count.followedBy.
 */
function simulateAcceptRequest(
  followId: string,
  userStore: SimulatedUser[],
  followStore: SimulatedUserFollow[],
): SimulatedUserFollow {
  const index = followStore.findIndex((f) => f.id === followId);

  if (index === -1) {
    throw new Error('Follow record not found');
  }

  const record = followStore[index];
  followStore[index] = { ...record, status: 'ACCEPTED', updatedAt: new Date() };

  const target = userStore.find((u) => u.id === record.followingId);
  if (target) {
    target._count.followedBy += 1;
  }

  return followStore[index];
}

/**
 * Mirrors rejectFollowRequestAction: removes the UserFollow record.
 */
function simulateRejectRequest(
  followId: string,
  followStore: SimulatedUserFollow[],
): SimulatedUserFollow {
  const index = followStore.findIndex((f) => f.id === followId);

  if (index === -1) {
    throw new Error('Follow record not found');
  }

  const [removed] = followStore.splice(index, 1);
  return removed;
}

/**
 * Mirrors the canViewContent derivation from the page Server Component.
 */
function canViewContent(
  target: SimulatedUser,
  viewerId: string | undefined,
  viewerFollow: SimulatedUserFollow | null,
): boolean {
  const isOwner = viewerId === target.id;
  const isAcceptedFollower = viewerFollow?.status === 'ACCEPTED';
  return isOwner || target.profileIsPublic || isAcceptedFollower;
}

/**
 * Mirrors the Activity tab visibility decision.
 * Returns 'content' for real data, 'placeholder' when the tab is hidden.
 */
function resolveActivityTabVisibility(
  target: SimulatedUser,
  isOwner: boolean,
): 'content' | 'placeholder' {
  if (isOwner) return 'content';
  if (!target.showActivity) return 'placeholder';
  return 'content';
}

/**
 * Mirrors the Likes tab visibility decision.
 */
function resolveLikesTabVisibility(
  target: SimulatedUser,
  isOwner: boolean,
): 'content' | 'placeholder' {
  if (isOwner) return 'content';
  if (!target.showLikedProducts) return 'placeholder';
  return 'content';
}

/**
 * Mirrors the username update sequential flow:
 * 1. Check availability
 * 2. If available, return { canUpdate: true }; otherwise { canUpdate: false }
 */
function simulateUsernameUpdateFlow(
  newUsername: string,
  requestingUserId: string,
  userStore: SimulatedUser[],
): { canUpdate: boolean; reason?: string } {
  const taken = userStore.some(
    (u) => u.username === newUsername && u.id !== requestingUserId,
  );

  if (taken) {
    return { canUpdate: false, reason: USER_PROFILE_ERROR_MESSAGES.USERNAME_TAKEN };
  }

  return { canUpdate: true };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Follow → Unfollow complete round-trip on a public profile', () => {
  it('follow creates an ACCEPTED record; unfollow removes it entirely', () => {
    const target = makeUser({ id: 'target_id', profileIsPublic: true });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [target, follower];
    const followStore: SimulatedUserFollow[] = [];

    // Follow
    const record = simulateFollow(follower.id, target.id, userStore, followStore);
    expect(record.status).toBe('ACCEPTED');
    expect(followStore).toHaveLength(1);

    // Unfollow
    simulateUnfollow(follower.id, target.id, userStore, followStore);
    expect(followStore).toHaveLength(0);
  });

  it('throws NOT_FOLLOWING if unfollow is called without a prior follow', () => {
    const target = makeUser({ id: 'target_id' });
    const userStore = [target];
    const followStore: SimulatedUserFollow[] = [];

    expect(() =>
      simulateUnfollow('follower_id', target.id, userStore, followStore),
    ).toThrow(USER_PROFILE_ERROR_MESSAGES.NOT_FOLLOWING);
  });
});

describe('Follower count changes after follow and unfollow', () => {
  it('increments _count.followedBy after a successful follow', () => {
    const target = makeUser({ id: 'target_id', profileIsPublic: true });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [target, follower];
    const followStore: SimulatedUserFollow[] = [];

    expect(target._count.followedBy).toBe(0);
    simulateFollow(follower.id, target.id, userStore, followStore);
    expect(target._count.followedBy).toBe(1);
  });

  it('decrements _count.followedBy after unfollowing', () => {
    const target = makeUser({ id: 'target_id', profileIsPublic: true });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [target, follower];
    const followStore: SimulatedUserFollow[] = [];

    simulateFollow(follower.id, target.id, userStore, followStore);
    expect(target._count.followedBy).toBe(1);

    simulateUnfollow(follower.id, target.id, userStore, followStore);
    expect(target._count.followedBy).toBe(0);
  });

  it('does not increment count when the follow has PENDING status (private profile)', () => {
    const privateTarget = makeUser({ id: 'private_id', profileIsPublic: false });
    const follower = makeUser({ id: 'follower_id', username: 'follower' });
    const userStore = [privateTarget, follower];
    const followStore: SimulatedUserFollow[] = [];

    const record = simulateFollow(follower.id, privateTarget.id, userStore, followStore);
    expect(record.status).toBe('PENDING');
    expect(privateTarget._count.followedBy).toBe(0); // count only increases on ACCEPTED
  });
});

describe('Private profile: follow request chain to NotificationBell', () => {
  it('a follow on a private profile creates a PENDING record that appears in pending requests', () => {
    const owner = makeUser({ id: 'owner_id', profileIsPublic: false });
    const requester = makeUser({ id: 'requester_id', username: 'requester' });
    const userStore = [owner, requester];
    const followStore: SimulatedUserFollow[] = [];

    simulateFollow(requester.id, owner.id, userStore, followStore);

    const pending = simulateGetPendingRequests(owner.id, followStore);
    expect(pending).toHaveLength(1);
    expect(pending[0].followerId).toBe(requester.id);
    expect(pending[0].status).toBe('PENDING');
  });
});

describe('Private profile: PENDING → accept → canViewContent flips', () => {
  it('accepting a pending request upgrades status to ACCEPTED and allows content access', () => {
    const owner = makeUser({ id: 'owner_id', profileIsPublic: false });
    const requester = makeUser({ id: 'requester_id', username: 'requester' });
    const userStore = [owner, requester];
    const followStore: SimulatedUserFollow[] = [];

    // Requester sends a follow request → PENDING
    const followRecord = simulateFollow(requester.id, owner.id, userStore, followStore);
    expect(followRecord.status).toBe('PENDING');

    // canViewContent is false while PENDING
    expect(canViewContent(owner, requester.id, followRecord)).toBe(false);

    // Owner accepts the request
    const accepted = simulateAcceptRequest(followRecord.id, userStore, followStore);
    expect(accepted.status).toBe('ACCEPTED');

    // canViewContent is now true
    expect(canViewContent(owner, requester.id, accepted)).toBe(true);

    // Follower count also increments on accept
    expect(owner._count.followedBy).toBe(1);
  });
});

describe('Private profile: PENDING → reject → canViewContent stays false', () => {
  it('rejecting a pending request removes the record and access remains blocked', () => {
    const owner = makeUser({ id: 'owner_id', profileIsPublic: false });
    const requester = makeUser({ id: 'requester_id', username: 'requester' });
    const userStore = [owner, requester];
    const followStore: SimulatedUserFollow[] = [];

    // Requester sends a follow request → PENDING
    const followRecord = simulateFollow(requester.id, owner.id, userStore, followStore);

    // Owner rejects the request
    simulateRejectRequest(followRecord.id, followStore);

    // Record no longer exists
    expect(followStore).toHaveLength(0);

    // canViewContent is still false (no follow record)
    expect(canViewContent(owner, requester.id, null)).toBe(false);
  });
});

describe('Activity tab visibility: showActivity = false for non-owner', () => {
  it('shows placeholder when showActivity is false and the viewer is not the owner', () => {
    const target = makeUser({ id: 'owner_id', showActivity: false });

    const visibility = resolveActivityTabVisibility(target, false);

    expect(visibility).toBe('placeholder');
  });

  it('shows content when showActivity is true for any viewer', () => {
    const target = makeUser({ id: 'owner_id', showActivity: true });

    const visibility = resolveActivityTabVisibility(target, false);

    expect(visibility).toBe('content');
  });

  it('owner always sees content even when showActivity is false', () => {
    const target = makeUser({ id: 'owner_id', showActivity: false });

    const visibility = resolveActivityTabVisibility(target, true);

    expect(visibility).toBe('content');
  });
});

describe('Likes tab visibility: showLikedProducts = false for non-owner', () => {
  it('shows placeholder when showLikedProducts is false and the viewer is not the owner', () => {
    const target = makeUser({ id: 'owner_id', showLikedProducts: false });

    const visibility = resolveLikesTabVisibility(target, false);

    expect(visibility).toBe('placeholder');
  });

  it('owner always sees liked products even when showLikedProducts is false', () => {
    const target = makeUser({ id: 'owner_id', showLikedProducts: false });

    const visibility = resolveLikesTabVisibility(target, true);

    expect(visibility).toBe('content');
  });
});

describe('Username change: availability check → update unblocked when available', () => {
  it('returns canUpdate true when the new username is not taken by any other user', () => {
    const requestingUser = makeUser({ id: 'user_1', username: 'old_name' });
    const userStore: SimulatedUser[] = [requestingUser];

    const result = simulateUsernameUpdateFlow('new_name', requestingUser.id, userStore);

    expect(result.canUpdate).toBe(true);
    expect(result.reason).toBeUndefined();
  });

  it('returns canUpdate false with USERNAME_TAKEN reason when another user already has that name', () => {
    const existingUser = makeUser({ id: 'user_2', username: 'taken_name' });
    const requestingUser = makeUser({ id: 'user_1', username: 'my_name' });
    const userStore: SimulatedUser[] = [existingUser, requestingUser];

    const result = simulateUsernameUpdateFlow('taken_name', requestingUser.id, userStore);

    expect(result.canUpdate).toBe(false);
    expect(result.reason).toBe(USER_PROFILE_ERROR_MESSAGES.USERNAME_TAKEN);
  });
});

describe('NotificationBell count reaches 0 after all pending requests are accepted', () => {
  it('pending count drains to zero after accepting all requests', () => {
    const owner = makeUser({ id: 'owner_id' });
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', owner.id, 'PENDING'),
      makeFollow('follow_2', 'user_b', owner.id, 'PENDING'),
    ];
    const userStore = [owner];

    // Initially 2 pending requests
    let pending = simulateGetPendingRequests(owner.id, followStore);
    expect(pending).toHaveLength(2);

    // Accept both
    simulateAcceptRequest('follow_1', userStore, followStore);
    simulateAcceptRequest('follow_2', userStore, followStore);

    // Pending count now reaches 0
    pending = simulateGetPendingRequests(owner.id, followStore);
    expect(pending).toHaveLength(0);

    // Follower count incremented for each accepted request
    expect(owner._count.followedBy).toBe(2);
  });
});
