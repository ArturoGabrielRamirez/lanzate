/**
 * Email Change Actions Tests
 *
 * Tests critical business logic paths in the email change server actions:
 * - handleRequestEmailChangeAction: same email rejection, duplicate request prevention
 * - handleCancelEmailChangeAction: guard when no active request exists
 * - handleCheckEmailChangeStatusAction: completion detection logic
 *
 * All external dependencies (Supabase, Prisma data functions, requireAuth) are mocked.
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

// --- Mock all external dependencies before importing actions ---

mock.module('next/cache', () => ({
  revalidatePath: mock(() => {}),
}));

// next-intl's server helpers need a request too
mock.module('next-intl/server', () => ({
  getLocale: async () => 'es',
  getTranslations: async () => (key: string) => key,
}));

// The action reads the host from the request headers, which only exist inside a request
mock.module('next/headers', () => ({
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', {
  requireAuth: mock(async () => ({
    authUser: {
      id: 'supabase-user-id',
      email: 'current@example.com',
      user_metadata: {},
      new_email: undefined,
    },
    dbUser: {
      id: 'db-user-id',
      email: 'current@example.com',
    },
  })),
}));

const mockSignInWithPassword = mock(async () => ({ error: null }));
const mockUpdateUser = mock(async () => ({ error: null }));

mock.module('@/lib/supabase/server', () => ({
  createClient: mock(async () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      updateUser: mockUpdateUser,
    },
  })),
}));

const mockFindActive = mock(async () => null);
const mockCreate = mock(async () => ({ id: 'req-id', newEmail: 'new@example.com' }));
const mockUpdate = mock(async () => ({}));
const mockUpdateUserData = mock(async () => ({}));

mock.module('@/features/auth/data', () => mockBarrelExports('features/auth/data/index.ts', {
  findActiveEmailChangeRequestData: mockFindActive,
  createEmailChangeRequestData: mockCreate,
  updateEmailChangeRequestData: mockUpdate,
  updateUserData: mockUpdateUserData,
}));

mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: mock(async () => ({})),
}));

mock.module('@/lib/prisma', () => ({
  prisma: {
    emailChangeRequest: {
      findFirst: mock(async () => null),
    },
  },
}));

// --- Tests ---

describe('handleRequestEmailChangeAction', () => {
  it('should return hasError=true when newEmail is the same as the current email', async () => {
    const { handleRequestEmailChangeAction } = await import(
      '@/features/auth/actions/handle-request-email-change.action'
    );

    const result = await handleRequestEmailChangeAction({
      newEmail: 'current@example.com',
      currentPassword: 'MyPassword123',
    });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.sameEmail');
    expect(result.payload).toBeNull();
  });

  it('should return hasError=true when an active email change request already exists', async () => {
    // Temporarily make mockFindActive return an active request
    mockFindActive.mockImplementation(async () => ({
      id: 'existing-req-id',
      userId: 'db-user-id',
      oldEmail: 'current@example.com',
      newEmail: 'pending@example.com',
      expiresAt: new Date(Date.now() + 60000),
      completed: false,
      cancelledAt: null,
      completedAt: null,
      createdAt: new Date(),
      oldEmailConfirmed: false,
      newEmailConfirmed: false,
      oldEmailConfirmedAt: null,
      newEmailConfirmedAt: null,
    }) as unknown as null);

    const { handleRequestEmailChangeAction } = await import(
      '@/features/auth/actions/handle-request-email-change.action'
    );

    const result = await handleRequestEmailChangeAction({
      newEmail: 'another@example.com',
      currentPassword: 'MyPassword123',
    });

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.emailChangeAlreadyPending');
    expect(result.payload).toBeNull();

    // Restore
    mockFindActive.mockImplementation(async () => null);
  });
});

describe('handleCancelEmailChangeAction', () => {
  it('should return hasError=true when no active request exists', async () => {
    mockFindActive.mockImplementation(async () => null);

    const { handleCancelEmailChangeAction } = await import(
      '@/features/auth/actions/handle-cancel-email-change.action'
    );

    const result = await handleCancelEmailChangeAction();

    expect(result.hasError).toBe(true);
    expect(result.message).toBe('auth.errors.emailChangeNotFound');
    expect(result.payload).toBeNull();
  });
});

describe('handleCheckEmailChangeStatusAction - completion detection', () => {
  it('should detect completion when authUser.email matches newEmail and new_email is absent', async () => {
    // Auth user email matches the pending request's newEmail
    const { requireAuth } = await import('@/features/auth/utils');
    (requireAuth as ReturnType<typeof mock>).mockImplementation(async () => ({
      authUser: {
        id: 'supabase-user-id',
        email: 'new@example.com',
        user_metadata: {},
        new_email: undefined,
      },
      dbUser: { id: 'db-user-id', email: 'current@example.com' },
    }));

    mockFindActive.mockImplementation(async () => ({
      id: 'req-id',
      userId: 'db-user-id',
      oldEmail: 'current@example.com',
      newEmail: 'new@example.com',
      expiresAt: new Date(Date.now() + 60000),
      completed: false,
      cancelledAt: null,
      completedAt: null,
      createdAt: new Date(),
      oldEmailConfirmed: true,
      newEmailConfirmed: false,
      oldEmailConfirmedAt: new Date(),
      newEmailConfirmedAt: null,
    }) as unknown as null);

    const { handleCheckEmailChangeStatusAction } = await import(
      '@/features/auth/actions/handle-check-email-change-status.action'
    );

    const result = await handleCheckEmailChangeStatusAction();

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.emailChangeCompleted');
  });
});
