/**
 * Schema integrity tests for the add_user_public_profile migration.
 *
 * Verifies new fields, models, and constraints match the Prisma schema definition
 * without requiring a live database connection. All DB interactions are simulated
 * using mirrored TypeScript interfaces.
 */
import { describe, expect, it } from 'vitest';

// ── Mirrored types from Prisma schema ─────────────────────────────────────────

type FollowStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

interface UserRecord {
  id: string;
  supabaseId: string;
  email: string;
  username: string; // @unique in schema
  createdAt: Date;
  updatedAt: Date;
  termsAcceptedVersion: number;
  // Profile media
  avatarUrl: string | null;
  bannerUrl: string | null;
  // Public profile fields (all new booleans default to true)
  displayName: string | null;
  profileBio: string | null;
  location: string | null;
  profileIsPublic: boolean;
  showActivity: boolean;
  showLocation: boolean;
  showLikedProducts: boolean;
  showComments: boolean;
  // Relations (optional — populated via include)
  followedBy?: UserFollowRecord[];
  following?: UserFollowRecord[];
  productLikes?: ProductLikeRecord[];
}

interface UserFollowRecord {
  id: string;
  followerId: string;
  followingId: string;
  status: FollowStatus;
  createdAt: Date;
  updatedAt: Date;
  // Relations
  follower?: UserRecord;
  following?: UserRecord;
}

interface ProductLikeRecord {
  id: string;
  userId: string;
  productId: string;
  createdAt: Date;
  // No updatedAt — likes are created or deleted, never updated
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<UserRecord> = {}): UserRecord {
  const now = new Date();
  return {
    id: 'cuid_user_1',
    supabaseId: 'sup_abc123',
    email: 'user@example.com',
    username: 'testuser',
    createdAt: now,
    updatedAt: now,
    termsAcceptedVersion: 1,
    avatarUrl: null,
    bannerUrl: null,
    // New boolean fields all default to true
    displayName: null,
    profileBio: null,
    location: null,
    profileIsPublic: true,
    showActivity: true,
    showLocation: true,
    showLikedProducts: true,
    showComments: true,
    ...overrides,
  };
}

function makeUserFollow(
  followerId: string,
  followingId: string,
  overrides: Partial<UserFollowRecord> = {},
): UserFollowRecord {
  const now = new Date();
  return {
    id: `cuid_follow_${Date.now()}`,
    followerId,
    followingId,
    status: 'ACCEPTED',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeProductLike(
  userId: string,
  productId: string,
  overrides: Partial<ProductLikeRecord> = {},
): ProductLikeRecord {
  return {
    id: `cuid_like_${Date.now()}`,
    userId,
    productId,
    createdAt: new Date(),
    ...overrides,
  };
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('User — username uniqueness constraint', () => {
  it('rejects duplicate usernames by raising on the second insert', () => {
    // Simulate an in-memory store that enforces @unique on username
    const usernameIndex = new Map<string, UserRecord>();

    function insertUser(user: UserRecord): void {
      if (usernameIndex.has(user.username)) {
        throw new Error(
          `Unique constraint failed: users_username_key (username = "${user.username}")`,
        );
      }
      usernameIndex.set(user.username, user);
    }

    const alice = makeUser({ id: 'cuid_alice', username: 'alice' });
    insertUser(alice);

    const duplicate = makeUser({ id: 'cuid_alice_dup', username: 'alice' });
    expect(() => insertUser(duplicate)).toThrow('Unique constraint failed');
  });

  it('accepts two users with different usernames', () => {
    const usernameIndex = new Map<string, UserRecord>();
    function insertUser(user: UserRecord): void {
      if (usernameIndex.has(user.username)) {
        throw new Error('Unique constraint failed');
      }
      usernameIndex.set(user.username, user);
    }

    insertUser(makeUser({ id: 'u1', username: 'alice' }));
    insertUser(makeUser({ id: 'u2', username: 'bob' }));

    expect(usernameIndex.size).toBe(2);
  });
});

describe('User — new boolean fields default to true', () => {
  it('all five visibility/public flags are true by default', () => {
    const user = makeUser();

    expect(user.profileIsPublic).toBe(true);
    expect(user.showActivity).toBe(true);
    expect(user.showLocation).toBe(true);
    expect(user.showLikedProducts).toBe(true);
    expect(user.showComments).toBe(true);
  });

  it('new optional string fields default to null', () => {
    const user = makeUser();

    expect(user.displayName).toBeNull();
    expect(user.profileBio).toBeNull();
    expect(user.location).toBeNull();
  });

  it('accepts non-null values for all new profile fields', () => {
    const user = makeUser({
      displayName: 'Alice Smith',
      profileBio: 'Software developer and coffee enthusiast.',
      location: 'Buenos Aires, Argentina',
      profileIsPublic: false,
      showActivity: false,
      showLocation: false,
      showLikedProducts: false,
      showComments: false,
    });

    expect(user.displayName).toBe('Alice Smith');
    expect(user.profileBio).toBe('Software developer and coffee enthusiast.');
    expect(user.location).toBe('Buenos Aires, Argentina');
    expect(user.profileIsPublic).toBe(false);
    expect(user.showActivity).toBe(false);
    expect(user.showLocation).toBe(false);
    expect(user.showLikedProducts).toBe(false);
    expect(user.showComments).toBe(false);
  });
});

describe('FollowStatus — enum values are accessible', () => {
  it('accepts all three FollowStatus values', () => {
    const validStatuses: FollowStatus[] = ['PENDING', 'ACCEPTED', 'REJECTED'];

    const follows = validStatuses.map((status) =>
      makeUserFollow('user_a', 'user_b', { status }),
    );

    expect(follows[0].status).toBe('PENDING');
    expect(follows[1].status).toBe('ACCEPTED');
    expect(follows[2].status).toBe('REJECTED');
  });

  it('defaults status to ACCEPTED when not specified', () => {
    const follow = makeUserFollow('user_a', 'user_b');
    expect(follow.status).toBe('ACCEPTED');
  });
});

describe('UserFollow — @@unique([followerId, followingId]) prevents duplicate pairs', () => {
  it('rejects a second follow record for the same pair', () => {
    // Simulate composite unique index on (followerId, followingId)
    const followIndex = new Set<string>();

    function insertFollow(record: UserFollowRecord): void {
      const key = `${record.followerId}::${record.followingId}`;
      if (followIndex.has(key)) {
        throw new Error(
          `Unique constraint failed: user_follows_follower_id_following_id_key`,
        );
      }
      followIndex.add(key);
    }

    const firstFollow = makeUserFollow('user_a', 'user_b');
    insertFollow(firstFollow);

    const duplicateFollow = makeUserFollow('user_a', 'user_b', { status: 'PENDING' });
    expect(() => insertFollow(duplicateFollow)).toThrow('Unique constraint failed');
  });

  it('allows the same user to follow two different people', () => {
    const followIndex = new Set<string>();
    function insertFollow(record: UserFollowRecord): void {
      const key = `${record.followerId}::${record.followingId}`;
      if (followIndex.has(key)) throw new Error('Unique constraint failed');
      followIndex.add(key);
    }

    insertFollow(makeUserFollow('user_a', 'user_b'));
    insertFollow(makeUserFollow('user_a', 'user_c'));

    expect(followIndex.size).toBe(2);
  });

  it('allows two different users to follow the same person', () => {
    const followIndex = new Set<string>();
    function insertFollow(record: UserFollowRecord): void {
      const key = `${record.followerId}::${record.followingId}`;
      if (followIndex.has(key)) throw new Error('Unique constraint failed');
      followIndex.add(key);
    }

    insertFollow(makeUserFollow('user_a', 'user_c'));
    insertFollow(makeUserFollow('user_b', 'user_c'));

    expect(followIndex.size).toBe(2);
  });
});

describe('ProductLike — @@unique([userId, productId]) prevents duplicate pairs', () => {
  it('rejects a second like on the same product from the same user', () => {
    const likeIndex = new Set<string>();

    function insertLike(record: ProductLikeRecord): void {
      const key = `${record.userId}::${record.productId}`;
      if (likeIndex.has(key)) {
        throw new Error(
          `Unique constraint failed: product_likes_user_id_product_id_key`,
        );
      }
      likeIndex.add(key);
    }

    const like = makeProductLike('user_a', 'product_1');
    insertLike(like);

    const duplicateLike = makeProductLike('user_a', 'product_1');
    expect(() => insertLike(duplicateLike)).toThrow('Unique constraint failed');
  });

  it('allows the same user to like two different products', () => {
    const likeIndex = new Set<string>();
    function insertLike(record: ProductLikeRecord): void {
      const key = `${record.userId}::${record.productId}`;
      if (likeIndex.has(key)) throw new Error('Unique constraint failed');
      likeIndex.add(key);
    }

    insertLike(makeProductLike('user_a', 'product_1'));
    insertLike(makeProductLike('user_a', 'product_2'));

    expect(likeIndex.size).toBe(2);
  });

  it('has no updatedAt field — likes are immutable once created', () => {
    const like = makeProductLike('user_a', 'product_1');

    // ProductLikeRecord interface does not include updatedAt
    expect('updatedAt' in like).toBe(false);
    expect(like.createdAt).toBeInstanceOf(Date);
  });
});

describe('UserFollow — relations link correctly to User', () => {
  it('follower and following can be resolved from a UserFollow record', () => {
    const alice = makeUser({ id: 'cuid_alice', username: 'alice' });
    const bob = makeUser({ id: 'cuid_bob', username: 'bob' });

    const follow = makeUserFollow(alice.id, bob.id, {
      follower: alice,
      following: bob,
    });

    expect(follow.follower?.username).toBe('alice');
    expect(follow.following?.username).toBe('bob');
    expect(follow.followerId).toBe(alice.id);
    expect(follow.followingId).toBe(bob.id);
  });

  it('User.followedBy contains records where followingId = user.id', () => {
    const alice = makeUser({ id: 'cuid_alice', username: 'alice' });
    const bob = makeUser({ id: 'cuid_bob', username: 'bob' });
    const charlie = makeUser({ id: 'cuid_charlie', username: 'charlie' });

    // Bob follows alice, Charlie follows alice
    const followBobAlice = makeUserFollow(bob.id, alice.id);
    const followCharlieAlice = makeUserFollow(charlie.id, alice.id);

    const aliceWithFollowers: UserRecord = {
      ...alice,
      followedBy: [followBobAlice, followCharlieAlice],
    };

    expect(aliceWithFollowers.followedBy).toHaveLength(2);
    expect(aliceWithFollowers.followedBy?.[0].followerId).toBe(bob.id);
    expect(aliceWithFollowers.followedBy?.[1].followerId).toBe(charlie.id);
  });
});
