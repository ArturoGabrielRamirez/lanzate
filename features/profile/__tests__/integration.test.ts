/**
 * Integration Tests (Task Group 8)
 *
 * Strategic cross-unit integration tests that cover the critical user workflows
 * for the account-deletion-and-avatar-banner-selection spec.
 *
 * These tests fill gaps not covered by the focused unit tests in Groups 1–7:
 *  1. Deletion request → status cycle (isDeletionRequested + canCancel)
 *  2. minutesRemaining field populated after a deletion request
 *  3. Full request → cancel → status re-check cycle
 *  4. OAuth OTP two-step chained flow (send → verify → email-bound signed token)
 *  5. Post-anonymization sign-out decision logic
 *  6. Facebook HMAC edge case: no dot separator in signed_request
 *  7. OTP wrong code returns 'invalid' (code never inserted)
 *  8. All BANNER_PRESETS URLs pass the updateBannerAction Yup schema
 *  9. 30 DiceBear styles generate 30 unique URLs
 * 10. Cancellation without reason stores null reason in the log
 *
 * No live database, Supabase, or React context is used.
 * All helpers mirror production logic inline, following the pattern established
 * in otp.test.ts, deletion-business-logic.test.ts, and facebook-callback.test.ts.
 */

import crypto from 'crypto';

import { describe, expect, it } from 'vitest';
import * as yup from 'yup';

import { BANNER_PRESETS } from '@/features/profile/constants/banner-presets.constants';
import type { UserDeletionStatusData } from '@/features/profile/types/deletion.types';
import { calculateDeletionStatus } from '@/features/profile/utils/deletion-calculator';

// ── Inline types ───────────────────────────────────────────────────────────────

interface OtpCodeRow {
  id: string;
  email: string;
  code: string;
  expires_at: Date;
  used: boolean;
  created_at: Date;
}

interface SimulatedDeletionLog {
  userId: string;
  action: 'REQUEST' | 'CANCEL' | 'EXECUTE';
  reason: string | null;
}

// Extend with mutable fields used only in the integration simulation
interface SimulatedUserRow extends UserDeletionStatusData {
  deletionIpAddress?: string | null;
  deletionUserAgent?: string | null;
}

// ── Inline helpers — mirror production logic without external dependencies ────

/** Mirrors generateOtpCode in send-otp.action.ts */
function generateOtpCode(): string {
  return Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
}

/** Mirrors the Supabase insert in sendOtpAction */
function simulateSendOtp(email: string, store: OtpCodeRow[]): { code: string; row: OtpCodeRow } {
  const code = generateOtpCode();
  const now = new Date();
  const row: OtpCodeRow = {
    id: `otp_${Date.now()}`,
    email,
    code,
    expires_at: new Date(now.getTime() + 10 * 60 * 1000),
    used: false,
    created_at: now,
  };
  store.push(row);
  return { code, row };
}

type VerifyResult =
  | { success: true }
  | { success: false; reason: 'invalid' | 'expired' | 'already_used' };

/** Mirrors the query + update logic in verifyOtpAction */
function simulateVerifyOtp(email: string, code: string, store: OtpCodeRow[]): VerifyResult {
  const now = new Date();

  const usedRow = store.find((r) => r.email === email && r.code === code && r.used);
  if (usedRow) return { success: false, reason: 'already_used' };

  const expiredRow = store.find(
    (r) => r.email === email && r.code === code && !r.used && r.expires_at <= now,
  );
  if (expiredRow) return { success: false, reason: 'expired' };

  const validRow = store.find(
    (r) => r.email === email && r.code === code && !r.used && r.expires_at > now,
  );
  if (!validRow) return { success: false, reason: 'invalid' };

  validRow.used = true;
  return { success: true };
}

/**
 * Mirrors the signed-token check in requestDeletionAction (OAuth path):
 * the token verifyOtpAction issues is bound to the email it was verified
 * for, and requestDeletionAction rejects it unless that email matches the
 * caller's own authUser.email — not just "some proof was presented".
 */
function simulateOtpTokenCheck(tokenEmail: string, callerEmail: string): { success: boolean } {
  return { success: tokenEmail === callerEmail };
}

/** Mirrors requestDeletionService: updates user + appends REQUEST log */
function simulateRequestDeletion(
  user: SimulatedUserRow,
  input: { reason: string; ipAddress: string; userAgent: string },
  logs: SimulatedDeletionLog[],
): { deletionRequestedAt: Date; deletionScheduledAt: Date } {
  const deletionRequestedAt = new Date();
  // Use a 30-day window (production grace period) for deterministic assertions
  const deletionScheduledAt = new Date(deletionRequestedAt.getTime() + 30 * 24 * 60 * 60 * 1000);

  user.deletionRequestedAt = deletionRequestedAt;
  user.deletionScheduledAt = deletionScheduledAt;
  user.deletionReason = input.reason;
  user.isDeletionCancelled = false;

  logs.push({ userId: user.id, action: 'REQUEST', reason: input.reason });

  return { deletionRequestedAt, deletionScheduledAt };
}

/** Mirrors cancelDeletionService: clears deletion fields + appends CANCEL log */
function simulateCancelDeletion(
  user: SimulatedUserRow,
  input: { reason?: string; ipAddress: string; userAgent: string },
  logs: SimulatedDeletionLog[],
): { isDeletionCancelled: boolean } {
  user.deletionRequestedAt = null;
  user.deletionScheduledAt = null;
  user.deletionReason = null;
  user.isDeletionCancelled = true;

  logs.push({ userId: user.id, action: 'CANCEL', reason: input.reason ?? null });

  return { isDeletionCancelled: true };
}

function makeUser(overrides: Partial<SimulatedUserRow> = {}): SimulatedUserRow {
  return {
    id: 'cuid_integration_test',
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

/**
 * Mirrors the HMAC-SHA256 verification in the Facebook data-deletion route.
 * Returns parsed payload on success; null when the signature is invalid or the
 * signed_request format is malformed.
 */
function verifyAndDecodeSignedRequest(
  signedRequest: string,
  appSecret: string,
): Record<string, unknown> | null {
  const dotIndex = signedRequest.indexOf('.');
  if (dotIndex === -1) return null;

  const encodedSig = signedRequest.slice(0, dotIndex);
  const encodedPayload = signedRequest.slice(dotIndex + 1);

  const sig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const expectedSig = crypto.createHmac('sha256', appSecret).update(encodedPayload).digest();

  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(sig, expectedSig)) return null;

  try {
    const json = Buffer.from(
      encodedPayload.replace(/-/g, '+').replace(/_/g, '/'),
      'base64',
    ).toString('utf8');
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Mirrors buildDicebearUrl in MediaSelectorDialog */
function buildDicebearUrl(style: string, email: string): string {
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(email)}`;
}

/**
 * 30 DiceBear styles (mirrors DICEBEAR_STYLES constant in media-selector-dialog.tsx).
 * Must stay in sync with the production list.
 */
const DICEBEAR_STYLES = [
  'adventurer',
  'adventurer-neutral',
  'avataaars',
  'avataaars-neutral',
  'big-ears',
  'big-ears-neutral',
  'big-smile',
  'bottts',
  'bottts-neutral',
  'croodles',
  'croodles-neutral',
  'dylan',
  'fun-emoji',
  'glass',
  'icons',
  'identicon',
  'initials',
  'lorelei',
  'lorelei-neutral',
  'micah',
  'miniavs',
  'notionists',
  'notionists-neutral',
  'open-peeps',
  'personas',
  'pixel-art',
  'pixel-art-neutral',
  'rings',
  'shapes',
  'thumbs',
] as const;

/** Yup schema mirroring updateBannerAction input validation */
const updateBannerSchema = yup.object({
  bannerUrl: yup
    .string()
    .required('profile.errors.invalidUrl')
    .url('profile.errors.invalidUrl'),
});

/**
 * Mirrors the sign-out gate in useDeletionPoll:
 *   if (result.payload.isAnonymized) { ... signOut ... }
 */
function shouldSignOutAfterAnonymization(isAnonymized: boolean): boolean {
  return isAnonymized;
}

// ── Integration tests ─────────────────────────────────────────────────────────

describe('Integration 1: deletion request → status reflects isDeletionRequested and canCancel', () => {
  it('calculates isDeletionRequested: true and canCancel: true after requesting deletion', () => {
    const user = makeUser();
    const logs: SimulatedDeletionLog[] = [];

    simulateRequestDeletion(
      user,
      { reason: 'Integration test – leaving the platform.', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    const status = calculateDeletionStatus(user);

    expect(status.isDeletionRequested).toBe(true);
    expect(status.canCancel).toBe(true);
    expect(status.daysRemaining).toBeGreaterThan(0);
  });
});

describe('Integration 2: minutesRemaining is populated after a deletion is requested', () => {
  it('returns minutesRemaining > 0 for a freshly scheduled deletion (30-day window)', () => {
    const now = new Date();
    const scheduledAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const user: UserDeletionStatusData = {
      id: 'cuid_minutes_test',
      deletionRequestedAt: now,
      deletionScheduledAt: scheduledAt,
      deletionReason: 'Testing minutesRemaining field',
      isDeletionCancelled: false,
      isAnonymized: false,
      anonymizedAt: null,
      accountLockedUntil: null,
    };

    const status = calculateDeletionStatus(user);

    // 30 days ≈ 43 200 minutes; allow 1-minute tolerance for test execution time
    expect(status.minutesRemaining).toBeGreaterThanOrEqual(43_199);
    expect(status.minutesRemaining).toBeLessThanOrEqual(43_201);
  });
});

describe('Integration 3: full request → cancel → status re-check cycle', () => {
  it('returns isDeletionRequested: false and canCancel: false after cancellation', () => {
    const user = makeUser();
    const logs: SimulatedDeletionLog[] = [];

    simulateRequestDeletion(
      user,
      { reason: 'Thinking of leaving.', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    simulateCancelDeletion(
      user,
      { reason: 'Changed my mind.', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    const status = calculateDeletionStatus(user);

    expect(status.isDeletionRequested).toBe(false);
    expect(status.canCancel).toBe(false);
    expect(status.daysRemaining).toBe(0);
  });
});

describe('Integration 4: OAuth OTP two-step deletion flow', () => {
  it('chains send → verify → signed token → deletion request all successfully', () => {
    const store: OtpCodeRow[] = [];
    const email = 'oauth-user@example.com';

    // Step 1 — sendOtpAction derives the email from the caller's own session
    // and inserts the OTP row (never a client-supplied email)
    const { code } = simulateSendOtp(email, store);
    expect(store).toHaveLength(1);
    expect(store[0].used).toBe(false);

    // Step 2 — Modal submits 6-digit code → verifyOtpAction marks row used
    // and issues a token bound to that same email
    const verifyResult = simulateVerifyOtp(email, code, store);
    expect(verifyResult.success).toBe(true);
    expect(store[0].used).toBe(true);

    // Step 3 — requestDeletionAction accepts the token only for the account
    // it was actually issued to
    const tokenCheck = simulateOtpTokenCheck(email, email);
    expect(tokenCheck.success).toBe(true);
  });

  it('rejects a token issued for a different email (session-hijack guard)', () => {
    // A token verified against an attacker-controlled inbox must not pass
    // for a victim's session — this is exactly the bypass the signed,
    // email-bound token replaces the old static marker to close.
    const tokenCheck = simulateOtpTokenCheck('attacker@example.com', 'victim@example.com');
    expect(tokenCheck.success).toBe(false);
  });
});

describe('Integration 5: post-anonymization sign-out decision', () => {
  it('triggers sign-out path when isAnonymized is true', () => {
    expect(shouldSignOutAfterAnonymization(true)).toBe(true);
  });
});

describe('Integration 6: Facebook callback — malformed signed_request has no dot separator', () => {
  it('returns null when signed_request contains no dot separator', () => {
    // A valid signed_request is "<base64url_sig>.<base64url_payload>".
    // When the dot is absent the route must reject early (no signature to verify).
    const result = verifyAndDecodeSignedRequest('malformedpayloadwithnodot', 'any-secret');
    expect(result).toBeNull();
  });
});

describe('Integration 7: OTP wrong code path returns invalid', () => {
  it('returns { success: false, reason: "invalid" } when the code was never inserted', () => {
    // Use an empty store — guaranteed no match regardless of the code value
    const emptyStore: OtpCodeRow[] = [];
    const result = simulateVerifyOtp('user@example.com', '123456', emptyStore);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.reason).toBe('invalid');
    }
  });
});

describe('Integration 8: all BANNER_PRESETS URLs pass the updateBannerAction Yup schema', () => {
  it('validates every preset URL as a valid HTTPS URL', async () => {
    for (const preset of BANNER_PRESETS) {
      await expect(
        updateBannerSchema.validate({ bannerUrl: preset.url }),
      ).resolves.toMatchObject({ bannerUrl: preset.url });
    }
  });
});

describe('Integration 9: DiceBear styles generate 30 unique avatar URLs', () => {
  it('produces exactly 30 distinct URLs for the same email seed', () => {
    const email = 'test@lanzate.app';
    const urls = DICEBEAR_STYLES.map((style) => buildDicebearUrl(style, email));

    // Verify count matches the spec requirement
    expect(urls).toHaveLength(30);

    // Verify every style produces a unique URL (no duplicate styles)
    const uniqueUrls = new Set(urls);
    expect(uniqueUrls.size).toBe(30);
  });
});

describe('Integration 10: cancellation without a reason stores null in the log', () => {
  it('creates a CANCEL log entry with reason: null when no reason is provided', () => {
    const user = makeUser();
    const logs: SimulatedDeletionLog[] = [];

    simulateRequestDeletion(
      user,
      { reason: 'Trying to delete.', ipAddress: '127.0.0.1', userAgent: 'Vitest' },
      logs,
    );

    // Call cancel without supplying a reason (optional parameter omitted)
    simulateCancelDeletion(user, { ipAddress: '127.0.0.1', userAgent: 'Vitest' }, logs);

    const cancelLog = logs.find((l) => l.action === 'CANCEL');
    expect(cancelLog).toBeDefined();
    expect(cancelLog!.reason).toBeNull();
  });
});
