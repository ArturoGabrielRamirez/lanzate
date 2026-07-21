/**
 * Profile Settings Extension tests (Task Group 5).
 *
 * Verifies the business logic behind the "Perfil público" section added to
 * the /profile settings page. All DB interactions are simulated using
 * mirrored in-memory logic — no live database or Supabase connection needed.
 *
 * Covers:
 * 1. updatePublicProfileAction — saves displayName, profileBio, and location correctly
 * 2. checkUsernameAvailabilityAction — returns a hasError response when username is taken
 * 3. usernameSchema — rejects usernames with spaces and special characters
 * 4. updatePublicProfileAction — persists privacy toggle values correctly
 */

import { describe, expect, it } from 'vitest';

import { editProfileSchema } from '@/features/user-profile/schemas/user-profile.schema';
import { usernameSchema } from '@/features/user-profile/schemas/user-profile.schema';
import { USER_PROFILE_ERROR_MESSAGES } from '@/features/user-profile/constants/messages';

// ── Mirrored types ─────────────────────────────────────────────────────────────

interface SimulatedUser {
  id: string;
  username: string;
  displayName: string | null;
  profileBio: string | null;
  location: string | null;
  profileIsPublic: boolean;
  showActivity: boolean;
  showLocation: boolean;
  showLikedProducts: boolean;
  showComments: boolean;
}

interface SimulatedUpdateInput {
  displayName?: string;
  profileBio?: string;
  location?: string;
  profileIsPublic?: boolean;
  showActivity?: boolean;
  showLocation?: boolean;
  showLikedProducts?: boolean;
  showComments?: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<SimulatedUser> = {}): SimulatedUser {
  return {
    id: 'cuid_user_1',
    username: 'testuser',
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

// ── Simulated logic ───────────────────────────────────────────────────────────

/**
 * Mirrors the data layer update applied by updatePublicProfileAction.
 * Applies partial input onto the user record (only provided keys are updated).
 */
function simulateUpdatePublicProfile(
  user: SimulatedUser,
  input: SimulatedUpdateInput,
): SimulatedUser {
  return {
    ...user,
    ...(input.displayName !== undefined && { displayName: input.displayName }),
    ...(input.profileBio !== undefined && { profileBio: input.profileBio }),
    ...(input.location !== undefined && { location: input.location }),
    ...(input.profileIsPublic !== undefined && { profileIsPublic: input.profileIsPublic }),
    ...(input.showActivity !== undefined && { showActivity: input.showActivity }),
    ...(input.showLocation !== undefined && { showLocation: input.showLocation }),
    ...(input.showLikedProducts !== undefined && { showLikedProducts: input.showLikedProducts }),
    ...(input.showComments !== undefined && { showComments: input.showComments }),
  };
}

/**
 * Mirrors checkUsernameAvailabilityData + action error logic.
 * Returns { hasError: false } when available, { hasError: true } when taken.
 */
function simulateCheckUsernameAvailabilityAction(
  username: string,
  requestingUserId: string,
  userStore: SimulatedUser[],
): { hasError: boolean; message: string } {
  const isTaken = userStore.some(
    (u) => u.username === username && u.id !== requestingUserId,
  );

  if (isTaken) {
    return { hasError: true, message: USER_PROFILE_ERROR_MESSAGES.USERNAME_TAKEN };
  }

  return { hasError: false, message: '' };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('updatePublicProfileAction — saves displayName, profileBio, and location correctly', () => {
  it('updates displayName, profileBio, and location from null to provided values', () => {
    const user = makeUser({ id: 'user_1', username: 'alice' });

    const updated = simulateUpdatePublicProfile(user, {
      displayName: 'Alice Smith',
      profileBio: 'Software developer and coffee enthusiast.',
      location: 'Buenos Aires, Argentina',
    });

    expect(updated.displayName).toBe('Alice Smith');
    expect(updated.profileBio).toBe('Software developer and coffee enthusiast.');
    expect(updated.location).toBe('Buenos Aires, Argentina');
    // Fields not in input remain unchanged
    expect(updated.profileIsPublic).toBe(true);
    expect(updated.showActivity).toBe(true);
  });

  it('validates profileBio respects the 500-character limit via editProfileSchema', async () => {
    const longBio = 'a'.repeat(501);

    await expect(
      editProfileSchema.validate({ profileBio: longBio }),
    ).rejects.toThrow();
  });

  it('validates displayName respects the 100-character limit via editProfileSchema', async () => {
    const longName = 'a'.repeat(101);

    await expect(
      editProfileSchema.validate({ displayName: longName }),
    ).rejects.toThrow();
  });

  it('accepts valid profileBio within 500 characters', async () => {
    const validBio = 'a'.repeat(500);

    const result = await editProfileSchema.validate({ profileBio: validBio });

    expect(result.profileBio).toBe(validBio);
  });
});

describe('checkUsernameAvailabilityAction — returns error when username is taken by another user', () => {
  it('returns hasError true when the username already belongs to a different user', () => {
    const existingUser = makeUser({ id: 'alice_id', username: 'alice' });
    const userStore: SimulatedUser[] = [existingUser];

    const result = simulateCheckUsernameAvailabilityAction(
      'alice',
      'different_user_id',
      userStore,
    );

    expect(result.hasError).toBe(true);
    expect(result.message).toBe(USER_PROFILE_ERROR_MESSAGES.USERNAME_TAKEN);
  });

  it('returns hasError false when the username is not taken by any other user', () => {
    const userStore: SimulatedUser[] = [makeUser({ id: 'user_1', username: 'bob' })];

    const result = simulateCheckUsernameAvailabilityAction(
      'alice',
      'user_1',
      userStore,
    );

    expect(result.hasError).toBe(false);
  });

  it('returns hasError false when the username belongs to the requesting user (self-check)', () => {
    const userStore: SimulatedUser[] = [makeUser({ id: 'alice_id', username: 'alice' })];

    const result = simulateCheckUsernameAvailabilityAction(
      'alice',
      'alice_id',
      userStore,
    );

    expect(result.hasError).toBe(false);
  });
});

describe('usernameSchema — rejects invalid formats', () => {
  it('rejects a username containing spaces', async () => {
    await expect(
      usernameSchema.validate({ username: 'hello world' }),
    ).rejects.toThrow();
  });

  it('rejects a username containing special characters (@, -, .)', async () => {
    await expect(
      usernameSchema.validate({ username: 'user@name' }),
    ).rejects.toThrow();
  });

  it('rejects a username with hyphens (only alphanumeric + underscore allowed)', async () => {
    await expect(
      usernameSchema.validate({ username: 'user-name' }),
    ).rejects.toThrow();
  });

  it('rejects a username shorter than 3 characters', async () => {
    await expect(
      usernameSchema.validate({ username: 'ab' }),
    ).rejects.toThrow();
  });

  it('rejects a username longer than 30 characters', async () => {
    await expect(
      usernameSchema.validate({ username: 'a'.repeat(31) }),
    ).rejects.toThrow();
  });

  it('accepts a valid username with only letters, numbers, and underscores', async () => {
    const result = await usernameSchema.validate({ username: 'valid_user_123' });

    expect(result.username).toBe('valid_user_123');
  });

  it('accepts a username at the minimum length boundary (3 characters)', async () => {
    const result = await usernameSchema.validate({ username: 'abc' });

    expect(result.username).toBe('abc');
  });
});

describe('updatePublicProfileAction — persists privacy toggle values correctly', () => {
  it('updates all five privacy toggles from true to false', () => {
    const user = makeUser({
      id: 'user_1',
      profileIsPublic: true,
      showActivity: true,
      showLocation: true,
      showLikedProducts: true,
      showComments: true,
    });

    const updated = simulateUpdatePublicProfile(user, {
      profileIsPublic: false,
      showActivity: false,
      showLocation: false,
      showLikedProducts: false,
      showComments: false,
    });

    expect(updated.profileIsPublic).toBe(false);
    expect(updated.showActivity).toBe(false);
    expect(updated.showLocation).toBe(false);
    expect(updated.showLikedProducts).toBe(false);
    expect(updated.showComments).toBe(false);
  });

  it('updates individual toggles without affecting others', () => {
    const user = makeUser({
      id: 'user_1',
      profileIsPublic: true,
      showActivity: true,
      showLocation: true,
      showLikedProducts: true,
      showComments: true,
    });

    // Only hide activity and location
    const updated = simulateUpdatePublicProfile(user, {
      showActivity: false,
      showLocation: false,
    });

    expect(updated.profileIsPublic).toBe(true);
    expect(updated.showActivity).toBe(false);
    expect(updated.showLocation).toBe(false);
    expect(updated.showLikedProducts).toBe(true);
    expect(updated.showComments).toBe(true);
  });

  it('validates boolean toggle values pass editProfileSchema without error', async () => {
    const result = await editProfileSchema.validate({
      profileIsPublic: false,
      showActivity: false,
      showLocation: true,
      showLikedProducts: true,
      showComments: false,
    });

    expect(result.profileIsPublic).toBe(false);
    expect(result.showActivity).toBe(false);
    expect(result.showLocation).toBe(true);
    expect(result.showLikedProducts).toBe(true);
    expect(result.showComments).toBe(false);
  });
});
