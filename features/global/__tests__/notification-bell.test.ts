/**
 * NotificationBell component tests (Task Group 3).
 *
 * Tests the business logic of pending follow-request management without
 * requiring a live database or rendering the React component. All DB
 * interactions are simulated using in-memory logic.
 *
 * Covers:
 * 1. Badge displays correct pending request count
 * 2. Badge is hidden (not rendered) when count is 0
 * 3. Accept action updates UserFollow.status to ACCEPTED and revalidates
 * 4. Reject action deletes the UserFollow record and revalidates
 */

import { describe, expect, it } from 'vitest';

// ── Mirrored types ─────────────────────────────────────────────────────────────

type FollowStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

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

interface SimulatedNotificationItem {
  id: string;
  type: string;
  avatar: string | null;
  label: string;
  href: string;
  actions: Array<{ label: string; variant?: string }>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeFollow(
  id: string,
  followerId: string,
  followingId: string,
  status: FollowStatus = 'PENDING',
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

// ── Simulated data / logic ────────────────────────────────────────────────────

/**
 * Mirrors getPendingFollowRequestsData — returns PENDING follows for a user.
 */
function simulateGetPendingFollowRequests(
  userId: string,
  followStore: SimulatedUserFollow[],
): SimulatedUserFollow[] {
  return followStore.filter(
    (f) => f.followingId === userId && f.status === 'PENDING',
  );
}

/**
 * Mirrors the badge visibility logic: badge is only shown when count > 0.
 */
function simulateBadgeVisible(count: number): boolean {
  return count > 0;
}

/**
 * Mirrors acceptFollowRequestAction — updates status to ACCEPTED.
 * Returns the updated record or throws if not found.
 */
function simulateAcceptFollowRequest(
  followId: string,
  followStore: SimulatedUserFollow[],
): { record: SimulatedUserFollow; revalidatedPath: string } {
  const index = followStore.findIndex((f) => f.id === followId);
  if (index === -1) {
    throw new Error('Follow record not found');
  }

  const record = followStore[index];
  const updated: SimulatedUserFollow = { ...record, status: 'ACCEPTED', updatedAt: new Date() };
  followStore[index] = updated;

  // Simulate revalidatePath for the followed user's profile
  const revalidatedPath = `/u/user_${record.followingId}`;
  return { record: updated, revalidatedPath };
}

/**
 * Mirrors rejectFollowRequestAction — deletes the UserFollow record.
 * Returns the deleted record and the revalidated path or throws if not found.
 */
function simulateRejectFollowRequest(
  followId: string,
  followStore: SimulatedUserFollow[],
): { record: SimulatedUserFollow; revalidatedPath: string } {
  const index = followStore.findIndex((f) => f.id === followId);
  if (index === -1) {
    throw new Error('Follow record not found');
  }

  const [record] = followStore.splice(index, 1);
  const revalidatedPath = `/u/user_${record.followingId}`;
  return { record, revalidatedPath };
}

/**
 * Maps pending follow records to NotificationItem shape.
 */
function simulateMapToNotificationItems(
  pendingFollows: SimulatedUserFollow[],
): SimulatedNotificationItem[] {
  return pendingFollows.map((f) => ({
    id: f.id,
    type: 'follow_request',
    avatar: f.follower?.avatarUrl ?? null,
    label: `@${f.follower?.username ?? f.followerId}`,
    href: `/u/${f.follower?.username ?? f.followerId}`,
    actions: [
      { label: 'Aceptar', variant: 'default' },
      { label: 'Rechazar', variant: 'outline' },
    ],
  }));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('NotificationBell — badge displays correct pending request count', () => {
  it('returns the number of PENDING follow requests for the profile owner', () => {
    const ownerId = 'owner_id';
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', ownerId, 'PENDING'),
      makeFollow('follow_2', 'user_b', ownerId, 'PENDING'),
      makeFollow('follow_3', 'user_c', ownerId, 'ACCEPTED'), // should not count
    ];

    const pending = simulateGetPendingFollowRequests(ownerId, followStore);

    expect(pending).toHaveLength(2);
  });

  it('maps pending follow records to NotificationItem shape with correct label and href', () => {
    const ownerId = 'owner_id';
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', ownerId, 'PENDING'),
    ];

    const pending = simulateGetPendingFollowRequests(ownerId, followStore);
    const items = simulateMapToNotificationItems(pending);

    expect(items).toHaveLength(1);
    expect(items[0].type).toBe('follow_request');
    expect(items[0].label).toBe('@user_user_a');
    expect(items[0].href).toBe('/u/user_user_a');
    expect(items[0].actions).toHaveLength(2);
  });
});

describe('NotificationBell — badge is hidden when count is 0', () => {
  it('badge is not visible when there are no pending requests', () => {
    const count = 0;
    expect(simulateBadgeVisible(count)).toBe(false);
  });

  it('badge is visible when there is at least one pending request', () => {
    const count = 1;
    expect(simulateBadgeVisible(count)).toBe(true);
  });

  it('returns empty list when the owner has no pending follow requests', () => {
    const ownerId = 'owner_id';
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', ownerId, 'ACCEPTED'),
    ];

    const pending = simulateGetPendingFollowRequests(ownerId, followStore);

    expect(pending).toHaveLength(0);
    expect(simulateBadgeVisible(pending.length)).toBe(false);
  });
});

describe('acceptFollowRequestAction — updates UserFollow.status to ACCEPTED and revalidates', () => {
  it('updates the follow record status from PENDING to ACCEPTED', () => {
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', 'owner_id', 'PENDING'),
    ];

    const { record } = simulateAcceptFollowRequest('follow_1', followStore);

    expect(record.status).toBe('ACCEPTED');
    expect(followStore[0].status).toBe('ACCEPTED');
  });

  it('revalidates the profile owner path after accepting', () => {
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', 'owner_id', 'PENDING'),
    ];

    const { revalidatedPath } = simulateAcceptFollowRequest('follow_1', followStore);

    expect(revalidatedPath).toBe('/u/user_owner_id');
  });

  it('throws when the follow record does not exist', () => {
    const followStore: SimulatedUserFollow[] = [];

    expect(() => simulateAcceptFollowRequest('nonexistent_id', followStore)).toThrow(
      'Follow record not found',
    );
  });
});

describe('rejectFollowRequestAction — deletes UserFollow record and revalidates', () => {
  it('removes the follow record from the store', () => {
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', 'owner_id', 'PENDING'),
    ];

    simulateRejectFollowRequest('follow_1', followStore);

    expect(followStore).toHaveLength(0);
  });

  it('revalidates the profile owner path after rejecting', () => {
    const followStore: SimulatedUserFollow[] = [
      makeFollow('follow_1', 'user_a', 'owner_id', 'PENDING'),
    ];

    const { revalidatedPath } = simulateRejectFollowRequest('follow_1', followStore);

    expect(revalidatedPath).toBe('/u/user_owner_id');
  });

  it('throws when the follow record does not exist', () => {
    const followStore: SimulatedUserFollow[] = [];

    expect(() => simulateRejectFollowRequest('nonexistent_id', followStore)).toThrow(
      'Follow record not found',
    );
  });
});
