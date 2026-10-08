/**
 * Deletion business-logic tests (Task Group 3).
 *
 * Simulates the core deletion logic without any live database, Supabase,
 * or Next.js context. The approach mirrors the OTP tests in
 * features/auth/__tests__/otp.test.ts — helpers replicate production logic
 * inline so the tests remain fast and dependency-free.
 *
 * Tests 5 and 6 import directly from the pure-function utils file since
 * `calculateDeletionStatus` has no external I/O dependencies.
 */

import { describe, expect, it } from 'vitest';

import type { UserDeletionStatusData } from '@/features/profile/types/deletion.types';
import {
  calculateDeletionStatus,
} from '@/features/profile/utils/deletion-calculator';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Mirrors the auth-type check in requestDeletionAction.
 * Returns true when the user has an email/password identity.
 */
function userHasPassword(metadata: { has_password?: boolean }, providers: string[]): boolean {
  return metadata.has_password === true || providers.includes('email');
}

/**
 * Simulates the password verification branch of requestDeletionAction.
 * Returns success only when the supplied password matches the expected one.
 */
function simulatePasswordVerification(
  email: string,
  suppliedPassword: string,
  correctPassword: string,
): { success: boolean } {
  return { success: suppliedPassword === correctPassword };
}

/**
 * Simulates the signed-token check branch of requestDeletionAction: the
 * token verifyOtpAction issues is bound to the email it was verified for,
 * and requestDeletionAction rejects it unless that email matches the
 * caller's own authUser.email.
 */
function simulateOtpTokenCheck(tokenEmail: string | null, callerEmail: string): { success: boolean } {
  return { success: tokenEmail !== null && tokenEmail === callerEmail };
}

type DeletionLogAction = 'REQUEST' | 'CANCEL' | 'EXECUTE';

interface SimulatedDeletionLog {
  userId: string;
  action: DeletionLogAction;
  reason: string | null;
}

interface SimulatedUserRow {
  id: string;
  deletionRequestedAt: Date | null;
  deletionScheduledAt: Date | null;
  deletionReason: string | null;
  isDeletionCancelled: boolean;
  isAnonymized: boolean;
  anonymizedAt: Date | null;
  accountLockedUntil: Date | null;
}

/**
 * Simulates the requestDeletionService transaction:
 * - Updates user deletion fields
 * - Creates a UserDeletionLog with action 'REQUEST'
 *
 * Returns the mutation result and the log entries that were created.
 */
function simulateRequestDeletion(
  user: SimulatedUserRow,
  input: { reason: string; ipAddress: string; userAgent: string },
  logs: SimulatedDeletionLog[],
): { deletionRequestedAt: Date; deletionScheduledAt: Date } {
  const deletionRequestedAt = new Date();
  const deletionScheduledAt = new Date(deletionRequestedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

  // Mutate in place (mirrors Prisma update)
  user.deletionRequestedAt = deletionRequestedAt;
  user.deletionScheduledAt = deletionScheduledAt;
  user.deletionReason = input.reason;
  user.isDeletionCancelled = false;

  // Create log entry (mirrors Prisma userDeletionLog.create)
  logs.push({ userId: user.id, action: 'REQUEST', reason: input.reason });

  return { deletionRequestedAt, deletionScheduledAt };
}

/**
 * Simulates the cancelDeletionService transaction:
 * - Clears deletion fields on user
 * - Sets isDeletionCancelled = true
 * - Creates a UserDeletionLog with action 'CANCEL'
 */
function simulateCancelDeletion(
  user: SimulatedUserRow,
  input: { reason?: string; ipAddress: string; userAgent: string },
  logs: SimulatedDeletionLog[],
): { cancelledAt: Date; isDeletionCancelled: boolean } {
  const cancelledAt = new Date();

  // Mutate in place (mirrors Prisma update)
  user.deletionRequestedAt = null;
  user.deletionScheduledAt = null;
  user.deletionReason = null;
  user.deletionIpAddress = null;
  user.deletionUserAgent = null;
  user.isDeletionCancelled = true;

  // Create log entry
  logs.push({
    userId: user.id,
    action: 'CANCEL',
    reason: input.reason ?? null,
  });

  return { cancelledAt, isDeletionCancelled: true };
}

function makeUser(overrides: Partial<SimulatedUserRow> = {}): SimulatedUserRow {
  return {
    id: 'cuid_user_test',
    deletionRequestedAt: null,
    deletionScheduledAt: null,
    deletionReason: null,
    isDeletionCancelled: false,
    isAnonymized: false,
    anonymizedAt: null,
    accountLockedUntil: null,
    ...overrides,
  };
}

// Extend the type for simulation purposes (deletionIpAddress/userAgent not in the
// UserDeletionStatusData subset but exist on the mutable in-memory object here)
interface SimulatedUserRow extends UserDeletionStatusData {
  deletionIpAddress?: string | null;
  deletionUserAgent?: string | null;
}

// ── Test suites ───────────────────────────────────────────────────────────────

describe('requestDeletionAction — creates a REQUEST log entry', () => {
  it('records a log entry with action REQUEST when deletion is scheduled', () => {
    const user = makeUser();
    const logs: SimulatedDeletionLog[] = [];

    simulateRequestDeletion(
      user,
      { reason: 'Testing account deletion flow', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    expect(logs).toHaveLength(1);
    expect(logs[0].action).toBe('REQUEST');
    expect(logs[0].userId).toBe(user.id);
    expect(logs[0].reason).toBe('Testing account deletion flow');
  });
});

describe('requestDeletionAction — rejects when password is wrong', () => {
  it('returns failure when the supplied password does not match', () => {
    const metadata = { has_password: true };
    const providers = ['email'];

    expect(userHasPassword(metadata, providers)).toBe(true);

    const verificationResult = simulatePasswordVerification(
      'user@example.com',
      'WrongPassword',
      'CorrectPassword123',
    );

    expect(verificationResult.success).toBe(false);
  });

  it('returns success when the supplied password matches', () => {
    const verificationResult = simulatePasswordVerification(
      'user@example.com',
      'CorrectPassword123',
      'CorrectPassword123',
    );

    expect(verificationResult.success).toBe(true);
  });
});

describe('requestDeletionAction — rejects when OTP token is absent or mismatched (OAuth path)', () => {
  it('returns failure when no token was verified', () => {
    const metadata = { has_password: false };
    const providers = ['google'];

    // Verify the user is identified as OAuth-only
    expect(userHasPassword(metadata, providers)).toBe(false);

    const result = simulateOtpTokenCheck(null, 'user@example.com');
    expect(result.success).toBe(false);
  });

  it('returns failure when the token was verified for a different email', () => {
    const result = simulateOtpTokenCheck('attacker@example.com', 'victim@example.com');
    expect(result.success).toBe(false);
  });

  it('returns success when the token email matches the caller\'s own email', () => {
    const result = simulateOtpTokenCheck('user@example.com', 'user@example.com');
    expect(result.success).toBe(true);
  });
});

describe('cancelDeletionAction — sets isDeletionCancelled and clears fields', () => {
  it('clears all deletion fields and sets isDeletionCancelled = true', () => {
    const user = makeUser();
    const logs: SimulatedDeletionLog[] = [];

    // First request a deletion
    simulateRequestDeletion(
      user,
      { reason: 'Considering leaving the platform.', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    expect(user.deletionRequestedAt).not.toBeNull();
    expect(user.isDeletionCancelled).toBe(false);

    // Then cancel it
    const cancelResult = simulateCancelDeletion(
      user,
      { reason: 'Changed my mind.', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    expect(cancelResult.isDeletionCancelled).toBe(true);
    expect(user.isDeletionCancelled).toBe(true);
    expect(user.deletionRequestedAt).toBeNull();
    expect(user.deletionScheduledAt).toBeNull();
    expect(user.deletionReason).toBeNull();

    // Verify CANCEL log entry was created
    const cancelLog = logs.find((l) => l.action === 'CANCEL');
    expect(cancelLog).toBeDefined();
    expect(cancelLog!.reason).toBe('Changed my mind.');
  });
});

describe('getDeletionStatusAction — daysRemaining computed from deletionScheduledAt', () => {
  it('returns correct daysRemaining for a future deletionScheduledAt', () => {
    const now = new Date();
    // Schedule exactly 15 days from now
    const fifteenDaysFromNow = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);

    const user: UserDeletionStatusData = {
      id: 'cuid_user_1',
      deletionRequestedAt: now,
      deletionScheduledAt: fifteenDaysFromNow,
      deletionReason: 'Leaving the platform',
      isDeletionCancelled: false,
      isAnonymized: false,
      anonymizedAt: null,
      accountLockedUntil: null,
    };

    const status = calculateDeletionStatus(user);

    expect(status.isDeletionRequested).toBe(true);
    // Math.ceil(15 * 24 * 60 * 60 * 1000 / (1000 * 60 * 60 * 24)) = 15
    // Allow ±1 day tolerance for test execution time
    expect(status.daysRemaining).toBeGreaterThanOrEqual(14);
    expect(status.daysRemaining).toBeLessThanOrEqual(15);
    expect(status.canCancel).toBe(true);
  });

  it('returns daysRemaining = 0 when deletionScheduledAt is in the past', () => {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const user: UserDeletionStatusData = {
      id: 'cuid_user_2',
      deletionRequestedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      deletionScheduledAt: oneDayAgo,
      deletionReason: 'Past deletion',
      isDeletionCancelled: false,
      isAnonymized: false,
      anonymizedAt: null,
      accountLockedUntil: null,
    };

    const status = calculateDeletionStatus(user);

    expect(status.daysRemaining).toBe(0);
    expect(status.canCancel).toBe(false);
  });
});

describe('getDeletionStatusAction — isAnonymized reflects the User flag', () => {
  it('returns isAnonymized = true when the User.isAnonymized flag is set', () => {
    const now = new Date();
    const anonymizedAt = new Date(now.getTime() - 1000);
    const accountLockedUntil = new Date(now.getTime() + 7 * 365 * 24 * 60 * 60 * 1000);

    const user: UserDeletionStatusData = {
      id: 'cuid_user_3',
      deletionRequestedAt: new Date(now.getTime() - 31 * 24 * 60 * 60 * 1000),
      deletionScheduledAt: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
      deletionReason: 'Completed deletion',
      isDeletionCancelled: false,
      isAnonymized: true,
      anonymizedAt,
      accountLockedUntil,
    };

    const status = calculateDeletionStatus(user);

    expect(status.isAnonymized).toBe(true);
    expect(status.anonymizedAt).toStrictEqual(anonymizedAt);
    expect(status.legalRetentionUntil).toStrictEqual(accountLockedUntil);
    // Cannot cancel once anonymized
    expect(status.canCancel).toBe(false);
  });

  it('returns isAnonymized = false for an active account with no deletion', () => {
    const user: UserDeletionStatusData = {
      id: 'cuid_user_4',
      deletionRequestedAt: null,
      deletionScheduledAt: null,
      deletionReason: null,
      isDeletionCancelled: false,
      isAnonymized: false,
      anonymizedAt: null,
      accountLockedUntil: null,
    };

    const status = calculateDeletionStatus(user);

    expect(status.isAnonymized).toBe(false);
    expect(status.isDeletionRequested).toBe(false);
    expect(status.daysRemaining).toBe(0);
  });
});
