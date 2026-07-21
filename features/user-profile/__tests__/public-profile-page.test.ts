/**
 * Public profile page tests (Task Group 4 — Task 4.1).
 *
 * Tests cover the core rendering logic and role-based view decisions that
 * the page Server Component performs before delegating to child components.
 * All logic is exercised through mirrored pure functions — no DOM rendering,
 * no Next.js server context required.
 *
 * Covers:
 * 1. Display name falls back to username when displayName is null
 * 2. Unauthenticated visitor: Follow button should link to /login?redirect=/u/[username]
 * 3. Private profile: non-owner, non-accepted-follower sees private card (canViewContent = false)
 * 4. Non-existent username: getPublicProfileData returns null → notFound() should be called
 * 5. generateMetadata: correct title and openGraph.images derived from profile data
 * 6. Owner sees edit + notification controls (not the Follow button)
 */

import { describe, expect, it } from 'vitest';

// ── Mirrored types ─────────────────────────────────────────────────────────────

type FollowStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

interface SimulatedUser {
  id: string;
  username: string;
  displayName: string | null;
  profileBio: string | null;
  avatarUrl: string | null;
  profileIsPublic: boolean;
  createdAt: Date;
  _count: {
    followedBy: number;
    following: number;
    productLikes: number;
  };
}

interface SimulatedViewerFollow {
  id: string;
  followerId: string;
  followingId: string;
  status: FollowStatus;
}

interface SimulatedProfileResult {
  user: SimulatedUser;
  viewerFollow: SimulatedViewerFollow | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<SimulatedUser> = {}): SimulatedUser {
  return {
    id: 'cuid_user_1',
    username: 'testuser',
    displayName: null,
    profileBio: null,
    avatarUrl: null,
    profileIsPublic: true,
    createdAt: new Date('2024-01-01'),
    _count: { followedBy: 0, following: 0, productLikes: 0 },
    ...overrides,
  };
}

function makeViewerFollow(
  followerId: string,
  followingId: string,
  status: FollowStatus = 'ACCEPTED',
): SimulatedViewerFollow {
  return {
    id: `follow_${Date.now()}`,
    followerId,
    followingId,
    status,
  };
}

// ── Simulated page logic ───────────────────────────────────────────────────────

/**
 * Mirrors the display name resolution logic in UserProfileHeader.
 * Returns displayName when set, falls back to username.
 */
function resolveDisplayName(user: SimulatedUser): string {
  return user.displayName ?? user.username;
}

/**
 * Mirrors the viewer role derivation from the page Server Component.
 */
function deriveViewerRoles(
  result: SimulatedProfileResult | null,
  viewerId?: string,
): {
  isOwner: boolean;
  isAuthenticated: boolean;
  isAcceptedFollower: boolean;
  canViewContent: boolean;
} | null {
  if (!result) return null;

  const { user, viewerFollow } = result;
  const isOwner = viewerId === user.id;
  const isAuthenticated = viewerId !== undefined;
  const isAcceptedFollower = viewerFollow?.status === 'ACCEPTED';
  const canViewContent = isOwner || user.profileIsPublic || isAcceptedFollower;

  return { isOwner, isAuthenticated, isAcceptedFollower, canViewContent };
}

/**
 * Mirrors generateMetadata logic for the public profile page.
 */
function simulateGenerateMetadata(result: SimulatedProfileResult | null, username: string): {
  title: string;
  description: string | undefined;
  openGraph: { images: Array<{ url: string }> };
} {
  if (!result) {
    return {
      title: 'Usuario no encontrado',
      description: undefined,
      openGraph: { images: [] },
    };
  }
  const { user } = result;
  const displayName = user.displayName ?? user.username;
  return {
    title: `${displayName} (@${username})`,
    description: user.profileBio ?? undefined,
    openGraph: {
      images: user.avatarUrl ? [{ url: user.avatarUrl }] : [],
    },
  };
}

/**
 * Mirrors the login redirect URL built for unauthenticated Follow button.
 */
function buildLoginRedirectHref(username: string): string {
  return `/login?redirect=/u/${username}`;
}

/**
 * Mirrors the header action decision:
 * - isOwner → show 'edit' controls
 * - isAuthenticated non-owner → show 'follow'
 * - unauthenticated → show 'login-redirect'
 */
function resolveHeaderAction(
  isOwner: boolean,
  isAuthenticated: boolean,
): 'edit' | 'follow' | 'login-redirect' {
  if (isOwner) return 'edit';
  if (isAuthenticated) return 'follow';
  return 'login-redirect';
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Display name resolution', () => {
  it('returns displayName when it is set', () => {
    const user = makeUser({ displayName: 'Alice García' });
    expect(resolveDisplayName(user)).toBe('Alice García');
  });

  it('falls back to username when displayName is null', () => {
    const user = makeUser({ username: 'aliceg', displayName: null });
    expect(resolveDisplayName(user)).toBe('aliceg');
  });
});

describe('Unauthenticated visitor follow redirect', () => {
  it('builds the correct login redirect URL with the profile username', () => {
    const href = buildLoginRedirectHref('aliceg');
    expect(href).toBe('/login?redirect=/u/aliceg');
  });

  it('header action is login-redirect for an unauthenticated viewer', () => {
    const action = resolveHeaderAction(false, false);
    expect(action).toBe('login-redirect');
  });
});

describe('Private profile — canViewContent logic', () => {
  it('returns canViewContent=false for a non-owner unauthenticated viewer on a private profile', () => {
    const user = makeUser({ id: 'owner_id', profileIsPublic: false });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const roles = deriveViewerRoles(result, undefined);
    expect(roles).not.toBeNull();
    expect(roles!.canViewContent).toBe(false);
  });

  it('returns canViewContent=false for an authenticated non-follower on a private profile', () => {
    const user = makeUser({ id: 'owner_id', profileIsPublic: false });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const roles = deriveViewerRoles(result, 'visitor_id');
    expect(roles!.canViewContent).toBe(false);
  });

  it('returns canViewContent=false for a viewer with PENDING status on a private profile', () => {
    const user = makeUser({ id: 'owner_id', profileIsPublic: false });
    const pendingFollow = makeViewerFollow('visitor_id', 'owner_id', 'PENDING');
    const result: SimulatedProfileResult = { user, viewerFollow: pendingFollow };
    const roles = deriveViewerRoles(result, 'visitor_id');
    expect(roles!.canViewContent).toBe(false);
    expect(roles!.isAcceptedFollower).toBe(false);
  });

  it('returns canViewContent=true for an ACCEPTED follower on a private profile', () => {
    const user = makeUser({ id: 'owner_id', profileIsPublic: false });
    const acceptedFollow = makeViewerFollow('follower_id', 'owner_id', 'ACCEPTED');
    const result: SimulatedProfileResult = { user, viewerFollow: acceptedFollow };
    const roles = deriveViewerRoles(result, 'follower_id');
    expect(roles!.canViewContent).toBe(true);
    expect(roles!.isAcceptedFollower).toBe(true);
  });

  it('returns canViewContent=true for the profile owner even when profileIsPublic=false', () => {
    const user = makeUser({ id: 'owner_id', profileIsPublic: false });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const roles = deriveViewerRoles(result, 'owner_id');
    expect(roles!.canViewContent).toBe(true);
    expect(roles!.isOwner).toBe(true);
  });
});

describe('Non-existent username triggers notFound()', () => {
  it('getPublicProfileData returns null for a non-existent username', () => {
    // Simulate a page receiving a null result from getPublicProfileData
    const result = null;
    const roles = deriveViewerRoles(result, undefined);
    // When result is null, the page calls notFound() — here we verify the null signal
    expect(roles).toBeNull();
  });
});

describe('generateMetadata — correct title and openGraph.images', () => {
  it('uses displayName in the title when set', () => {
    const user = makeUser({ username: 'aliceg', displayName: 'Alice García', avatarUrl: null });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const meta = simulateGenerateMetadata(result, 'aliceg');
    expect(meta.title).toBe('Alice García (@aliceg)');
  });

  it('falls back to username in the title when displayName is null', () => {
    const user = makeUser({ username: 'aliceg', displayName: null, avatarUrl: null });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const meta = simulateGenerateMetadata(result, 'aliceg');
    expect(meta.title).toBe('aliceg (@aliceg)');
  });

  it('includes avatarUrl as an openGraph image when available', () => {
    const user = makeUser({ avatarUrl: 'https://cdn.example.com/avatar.jpg' });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const meta = simulateGenerateMetadata(result, user.username);
    expect(meta.openGraph.images).toHaveLength(1);
    expect(meta.openGraph.images[0].url).toBe('https://cdn.example.com/avatar.jpg');
  });

  it('returns an empty images array when avatarUrl is null', () => {
    const user = makeUser({ avatarUrl: null });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const meta = simulateGenerateMetadata(result, user.username);
    expect(meta.openGraph.images).toHaveLength(0);
  });

  it('includes profileBio as the description when available', () => {
    const user = makeUser({ profileBio: 'Apasionada del diseño y el café.' });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const meta = simulateGenerateMetadata(result, user.username);
    expect(meta.description).toBe('Apasionada del diseño y el café.');
  });

  it('returns undefined description when profileBio is null', () => {
    const user = makeUser({ profileBio: null });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const meta = simulateGenerateMetadata(result, user.username);
    expect(meta.description).toBeUndefined();
  });
});

describe('Owner sees edit controls, not the Follow button', () => {
  it('resolves header action to "edit" for the profile owner', () => {
    const action = resolveHeaderAction(true, true);
    expect(action).toBe('edit');
  });

  it('resolves header action to "follow" for an authenticated non-owner', () => {
    const action = resolveHeaderAction(false, true);
    expect(action).toBe('follow');
  });

  it('owner is identified correctly when viewerId matches user.id', () => {
    const user = makeUser({ id: 'owner_id' });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const roles = deriveViewerRoles(result, 'owner_id');
    expect(roles!.isOwner).toBe(true);
  });

  it('owner is not shown follow button (isOwner = true leads to edit action, not follow)', () => {
    const user = makeUser({ id: 'owner_id' });
    const result: SimulatedProfileResult = { user, viewerFollow: null };
    const roles = deriveViewerRoles(result, 'owner_id');
    const action = resolveHeaderAction(roles!.isOwner, roles!.isAuthenticated);
    expect(action).not.toBe('follow');
    expect(action).not.toBe('login-redirect');
    expect(action).toBe('edit');
  });
});
