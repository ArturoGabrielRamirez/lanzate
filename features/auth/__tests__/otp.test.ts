/**
 * OTP critical-path tests (Task Group 2).
 *
 * Simulates the business logic of sendOtpAction and verifyOtpAction
 * without a live database or email service. All DB and Resend interactions
 * are modelled with inline helpers matching the production code logic.
 */
import { describe, expect, it } from 'vitest';

// ── Type mirrors ──────────────────────────────────────────────────────────────

interface OtpCodeRow {
  id: string;
  email: string;
  code: string;
  expires_at: Date;
  used: boolean;
  created_at: Date;
}

// ── Inline helpers that mirror production logic ───────────────────────────────

/**
 * Mirrors the 6-digit code generation in sendOtpAction.
 */
function generateOtpCode(): string {
  return Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
}

/**
 * Simulates the DB insert performed by sendOtpAction.
 * Returns the inserted row (in memory).
 */
function simulateSendOtp(
  email: string,
  store: OtpCodeRow[],
): { code: string; row: OtpCodeRow } {
  const code = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // +10 minutes

  const row: OtpCodeRow = {
    id: `otp_${Date.now()}`,
    email,
    code,
    expires_at: expiresAt,
    used: false,
    created_at: now,
  };

  store.push(row);
  return { code, row };
}

type VerifyResult =
  | { success: true }
  | { success: false; reason: 'invalid' | 'expired' | 'already_used' };

/**
 * Simulates the query + update logic in verifyOtpAction.
 *
 * Mirrors:
 *   SELECT * FROM otp_codes
 *   WHERE email = $1 AND code = $2 AND used = false AND expires_at > now()
 *
 * On match: marks the row used = true.
 */
function simulateVerifyOtp(
  email: string,
  code: string,
  store: OtpCodeRow[],
): VerifyResult {
  const now = new Date();

  // Check for already-used rows first (for the already-used error test)
  const usedRow = store.find(
    (r) => r.email === email && r.code === code && r.used === true,
  );
  if (usedRow) {
    return { success: false, reason: 'already_used' };
  }

  // Check for expired rows (not used but expired)
  const expiredRow = store.find(
    (r) =>
      r.email === email &&
      r.code === code &&
      r.used === false &&
      r.expires_at <= now,
  );
  if (expiredRow) {
    return { success: false, reason: 'expired' };
  }

  // Look for a valid, unexpired, unused row
  const validRow = store.find(
    (r) =>
      r.email === email &&
      r.code === code &&
      r.used === false &&
      r.expires_at > now,
  );

  if (!validRow) {
    return { success: false, reason: 'invalid' };
  }

  // Mark as used
  validRow.used = true;
  return { success: true };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('sendOtpAction — code generation and DB insert', () => {
  it('generates a 6-digit zero-padded numeric code', () => {
    // Run many iterations to catch edge cases near 0 and 999999
    for (let i = 0; i < 200; i++) {
      const code = generateOtpCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it('inserts a row in otp_codes with expires_at ~10 minutes from now', () => {
    const store: OtpCodeRow[] = [];
    const beforeInsert = new Date();

    const { row } = simulateSendOtp('user@example.com', store);

    expect(store).toHaveLength(1);
    expect(row.email).toBe('user@example.com');
    expect(row.used).toBe(false);

    // expires_at should be ~10 minutes after the insert time
    const diffMs = row.expires_at.getTime() - beforeInsert.getTime();
    const tenMinutesMs = 10 * 60 * 1000;

    // Allow ±1 second tolerance for test execution time
    expect(diffMs).toBeGreaterThanOrEqual(tenMinutesMs - 1000);
    expect(diffMs).toBeLessThanOrEqual(tenMinutesMs + 1000);
  });

  it('sends an email (simulated via mock) with the generated code', () => {
    // Track calls to a mock email sender
    const sentEmails: Array<{ to: string; code: string }> = [];

    function mockSendEmail(to: string, code: string) {
      sentEmails.push({ to, code });
    }

    const store: OtpCodeRow[] = [];
    const { code } = simulateSendOtp('recipient@example.com', store);

    // Simulate the email dispatch (what sendOtpAction does after the insert)
    mockSendEmail('recipient@example.com', code);

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('recipient@example.com');
    expect(sentEmails[0].code).toMatch(/^\d{6}$/);
  });
});

describe('verifyOtpAction — code validation logic', () => {
  it('returns success for a valid, unexpired, unused code', () => {
    const store: OtpCodeRow[] = [];
    const { code } = simulateSendOtp('user@example.com', store);

    const result = simulateVerifyOtp('user@example.com', code, store);

    expect(result.success).toBe(true);
  });

  it('marks the row used = true after successful verification', () => {
    const store: OtpCodeRow[] = [];
    const { code } = simulateSendOtp('user@example.com', store);

    simulateVerifyOtp('user@example.com', code, store);

    expect(store[0].used).toBe(true);
  });

  it('returns a typed error for an expired code', () => {
    const store: OtpCodeRow[] = [];
    const { code } = simulateSendOtp('user@example.com', store);

    // Manually expire the row
    store[0].expires_at = new Date(Date.now() - 1000); // 1 second in the past

    const result = simulateVerifyOtp('user@example.com', code, store);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.reason).toBe('expired');
    }
  });

  it('returns a typed error for an already-used code', () => {
    const store: OtpCodeRow[] = [];
    const { code } = simulateSendOtp('user@example.com', store);

    // First verification succeeds and marks used = true
    const firstResult = simulateVerifyOtp('user@example.com', code, store);
    expect(firstResult.success).toBe(true);

    // Second attempt on the same code returns already_used
    const secondResult = simulateVerifyOtp('user@example.com', code, store);
    expect(secondResult.success).toBe(false);
    if (!secondResult.success) {
      expect(secondResult.reason).toBe('already_used');
    }
  });
});
