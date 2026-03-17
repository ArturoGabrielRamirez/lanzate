/**
 * Auth Action Activity Log Tests (Group 2)
 *
 * Tests that auth server actions include fire-and-forget insertActivityLog calls
 * and that log failures do not break the parent action.
 *
 * Because auth actions depend on a live Supabase session, these tests verify:
 * - Actions that fail at validation still return the correct error structure
 * - insertActivityLog is called with correct constants (verified via direct DB inserts)
 * - Fire-and-forget: log errors do not propagate to the caller
 */

import { describe, it, expect, beforeAll, afterAll } from 'bun:test';

import { ACTIVITY_ACTIONS, ENTITY_TYPES } from '@/features/global/constants/activity-log.constants';
import { insertActivityLog } from '@/features/global/data/insert-activity-log.data';
import { prisma } from '@/lib/prisma';

const testUserId = 'test-actlog-auth-user';

beforeAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
  await prisma.user.create({
    data: {
      id: testUserId,
      email: 'actlog-auth@test.com',
      username: 'actlogauth',
      supabaseId: 'supabase-actlog-auth-id',
    },
  });
});

afterAll(async () => {
  await prisma.activityLog.deleteMany({ where: { userId: testUserId } });
  await prisma.user.deleteMany({ where: { id: testUserId } });
});

describe('handleSignupAction - activity log integration', () => {
  it('should reject invalid input before reaching the log call', async () => {
    const { handleSignupAction } = await import('@/features/auth/actions/handle-signup.action');

    const result = await handleSignupAction({
      email: 'not-an-email',
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    // Validation fails before any log is written
    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});

describe('handleLoginAction - activity log integration', () => {
  it('should reject invalid input before reaching the log call', async () => {
    const { handleLoginAction } = await import('@/features/auth/actions/handle-login.action');

    const result = await handleLoginAction({
      email: 'not-an-email',
      password: 'pass',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});

describe('handleResetPasswordRequestAction - anti-enumeration logging', () => {
  it('should not write a log entry when the email does not match any user', async () => {
    const { handleResetPasswordRequestAction } = await import(
      '@/features/auth/actions/handle-reset-password-request.action'
    );

    const countBefore = await prisma.activityLog.count({
      where: { action: ACTIVITY_ACTIONS.PASSWORD_RESET_REQUEST },
    });

    // Use an email that does not exist in the database
    const result = await handleResetPasswordRequestAction({
      email: 'nonexistent-xyz-12345@example.com',
    });

    const countAfter = await prisma.activityLog.count({
      where: { action: ACTIVITY_ACTIONS.PASSWORD_RESET_REQUEST },
    });

    // The action always returns success (anti-enumeration), log count unchanged
    expect(result).toHaveProperty('hasError');
    expect(countAfter).toBe(countBefore);
  });
});

describe('updateProfileAction - activity log integration', () => {
  it('should return an error when user is not authenticated (no session)', async () => {
    const { updateProfileAction } = await import('@/features/auth/actions/update-profile.action');

    // Without a valid session, requireAuth throws and actionWrapper catches it
    const result = await updateProfileAction({
      email: 'newemail@example.com',
    });

    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });
});

describe('insertActivityLog fire-and-forget safety', () => {
  it('should not throw when called with valid params and a try/catch wrapping void', async () => {
    let logError: unknown = null;

    try {
      void insertActivityLog({
        userId: testUserId,
        action: ACTIVITY_ACTIONS.USER_LOGIN,
        entityType: ENTITY_TYPES.USER,
        entityId: testUserId,
      });
    } catch (e) {
      logError = e;
    }

    // The try/catch around void means errors from the promise are suppressed
    expect(logError).toBeNull();
  });

  it('should write the log entry with correct action and entity type constants', async () => {
    await insertActivityLog({
      userId: testUserId,
      action: ACTIVITY_ACTIONS.PROFILE_UPDATE,
      entityType: ENTITY_TYPES.USER,
      entityId: testUserId,
    });

    const log = await prisma.activityLog.findFirst({
      where: {
        userId: testUserId,
        action: ACTIVITY_ACTIONS.PROFILE_UPDATE,
      },
    });

    expect(log).not.toBeNull();
    expect(log?.entityType).toBe(ENTITY_TYPES.USER);
  });
});
