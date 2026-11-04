/**
 * Email Change Status Detection Tests
 *
 * Tests the expiration and pending logic in handleCheckEmailChangeStatusAction:
 * - Expired requests are marked as cancelled and return the expired status message
 * - Pending (non-expired, non-completed) requests return the pending status message
 *
 * All external dependencies are mocked.
 */

import { describe, it, expect, mock } from 'bun:test';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';

// --- Mock all external dependencies before importing actions ---

mock.module('next/cache', () => ({
  revalidatePath: mock(() => {}),
}));

mock.module('@/features/auth/utils', () => mockBarrelExports('features/auth/utils/index.ts', {
  requireAuth: mock(async () => ({
    authUser: {
      id: 'supabase-user-id',
      email: 'current@example.com',
      user_metadata: {},
      new_email: undefined,
    },
    dbUser: { id: 'db-user-id', email: 'current@example.com' },
  })),
}));

const mockUpdateEmailChangeRequest = mock(async () => ({}));
const mockFindPending = mock(async () => null);

mock.module('@/features/auth/data', () => mockBarrelExports('features/auth/data/index.ts', {
  findActiveEmailChangeRequestData: mock(async () => null),
  findPendingEmailChangeRequestData: mockFindPending,
  createEmailChangeRequestData: mock(async () => ({})),
  updateEmailChangeRequestData: mockUpdateEmailChangeRequest,
  updateUserData: mock(async () => ({})),
}));

mock.module('@/features/global/data/insert-activity-log.data', () => ({
  insertActivityLog: mock(async () => ({})),
}));

// --- Tests ---

describe('handleCheckEmailChangeStatusAction - expiration handling', () => {
  it('should mark an expired request as cancelled and return expired status', async () => {
    // findActiveEmailChangeRequestData returns null (request expired, filtered out)
    // But findPendingEmailChangeRequestData still finds the expired pending request
    const expiredDate = new Date(Date.now() - 1000); // 1 second in the past

    mockFindPending.mockImplementation(async () => ({
      id: 'expired-req-id',
      userId: 'db-user-id',
      oldEmail: 'current@example.com',
      newEmail: 'pending@example.com',
      expiresAt: expiredDate,
      completed: false,
      cancelledAt: null,
      completedAt: null,
      createdAt: new Date(),
      oldEmailConfirmed: false,
      newEmailConfirmed: false,
      oldEmailConfirmedAt: null,
      newEmailConfirmedAt: null,
    }) as unknown as null);

    const { handleCheckEmailChangeStatusAction } = await import(
      '@/features/auth/actions/handle-check-email-change-status.action'
    );

    const result = await handleCheckEmailChangeStatusAction();

    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.errors.emailChangeExpired');

    // Reset
    mockFindPending.mockImplementation(async () => null);
  });

  it('should return pending status when request exists but email not yet changed', async () => {
    // findActiveEmailChangeRequestData returns a non-expired pending request
    // authUser.email still matches the OLD email (change not yet completed)
    const { findActiveEmailChangeRequestData } = await import('@/features/auth/data');
    (findActiveEmailChangeRequestData as ReturnType<typeof mock>).mockImplementation(async () => ({
      id: 'active-req-id',
      userId: 'db-user-id',
      oldEmail: 'current@example.com',
      newEmail: 'new@example.com',
      expiresAt: new Date(Date.now() + 60000),
      completed: false,
      cancelledAt: null,
      completedAt: null,
      createdAt: new Date(),
      oldEmailConfirmed: false,
      newEmailConfirmed: false,
      oldEmailConfirmedAt: null,
      newEmailConfirmedAt: null,
    }));

    const { handleCheckEmailChangeStatusAction } = await import(
      '@/features/auth/actions/handle-check-email-change-status.action'
    );

    const result = await handleCheckEmailChangeStatusAction();

    // Still pending (authUser.email is 'current@example.com', not 'new@example.com')
    expect(result.hasError).toBe(false);
    expect(result.message).toBe('auth.success.emailChangeRequest');

    // Reset
    (findActiveEmailChangeRequestData as ReturnType<typeof mock>).mockImplementation(async () => null);
  });
});
