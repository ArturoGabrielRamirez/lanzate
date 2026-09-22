/**
 * Facebook Data-Deletion Callback Tests (Task Group 6).
 *
 * Tests the core logic of:
 *   1. HMAC-SHA256 signed-request verification (route layer)
 *   2. Deletion status page state determination (UI layer)
 *
 * No live database, Supabase, or HTTP connections are used.
 * Both behaviours are modelled with inline helpers that mirror
 * the production logic exactly.
 */

import crypto from 'crypto';

import { describe, expect, it } from 'vitest';

// ── Type mirrors ──────────────────────────────────────────────────────────────

interface DeletionLogEntry {
  userId: string;
  action: 'REQUEST' | 'CANCEL' | 'EXECUTE';
  additionalData?: Record<string, unknown> | null;
}

// ── Inline helpers that mirror production logic ───────────────────────────────

/**
 * Mirrors the HMAC-SHA256 verification in the Facebook data-deletion route.
 *
 * Facebook sends a `signed_request` as "<base64url_sig>.<base64url_payload>".
 * We re-compute the HMAC of the raw payload string and compare byte-for-byte.
 *
 * @returns parsed payload on success; null when the signature is invalid.
 */
function verifyAndDecodeSignedRequest(
  signedRequest: string,
  appSecret: string,
): Record<string, unknown> | null {
  const dotIndex = signedRequest.indexOf('.');
  if (dotIndex === -1) return null;

  const encodedSig = signedRequest.slice(0, dotIndex);
  const encodedPayload = signedRequest.slice(dotIndex + 1);

  // Decode the provided signature from base64url
  const sig = Buffer.from(encodedSig.replace(/-/g, '+').replace(/_/g, '/'), 'base64');

  // Compute the expected HMAC-SHA256 of the raw (still base64url) payload string
  const expectedSig = crypto
    .createHmac('sha256', appSecret)
    .update(encodedPayload)
    .digest();

  // Reject any length mismatch before running timingSafeEqual
  if (sig.length !== expectedSig.length) return null;

  const signaturesMatch = crypto.timingSafeEqual(sig, expectedSig);
  if (!signaturesMatch) return null;

  // Decode the JSON payload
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

/**
 * Helper: build a valid signed_request for a given payload and secret.
 * Mirrors exactly what Facebook would send.
 */
function buildSignedRequest(payload: Record<string, unknown>, appSecret: string): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  const sig = crypto
    .createHmac('sha256', appSecret)
    .update(encodedPayload)
    .digest('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');

  return `${sig}.${encodedPayload}`;
}

/**
 * Mirrors the status-page logic: determines which state to render
 * based on a set of deletion log entries for a user.
 *
 * Returns:
 *   'not-found'  – no log entry with the given confirmation_code
 *   'pending'    – REQUEST log found, no EXECUTE log for that user
 *   'completed'  – EXECUTE log found for the same user
 */
function resolveDeletionStatusState(
  confirmationCode: string,
  allLogs: DeletionLogEntry[],
): 'not-found' | 'pending' | 'completed' {
  // Find the log entry that carries the confirmation_code
  const referenceLog = allLogs.find(
    (log) =>
      log.additionalData != null &&
      (log.additionalData as Record<string, unknown>)['confirmation_code'] === confirmationCode,
  );

  if (!referenceLog) return 'not-found';

  // Check whether the same user has an EXECUTE log (anonymization happened)
  const executed = allLogs.some(
    (log) => log.userId === referenceLog.userId && log.action === 'EXECUTE',
  );

  return executed ? 'completed' : 'pending';
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Facebook data-deletion route — HMAC verification', () => {
  const APP_SECRET = 'test-app-secret-value';
  const FACEBOOK_PAYLOAD = { user_id: 'fb_user_123456', algorithm: 'HMAC-SHA256', issued_at: 1700000000 };

  it('returns null (invalid) for a signed_request with a wrong HMAC signature', () => {
    const validSignedRequest = buildSignedRequest(FACEBOOK_PAYLOAD, APP_SECRET);

    // Tamper: use a different secret to build a mismatching signature
    const tampered = buildSignedRequest(FACEBOOK_PAYLOAD, 'wrong-secret');

    // Split the tampered signature and attach it to the valid payload
    const tamperedSig = tampered.split('.')[0];
    const validPayload = validSignedRequest.split('.')[1];
    const mismatchedSignedRequest = `${tamperedSig}.${validPayload}`;

    const result = verifyAndDecodeSignedRequest(mismatchedSignedRequest, APP_SECRET);

    expect(result).toBeNull();
  });

  it('returns the decoded payload for a valid signed_request', () => {
    const signedRequest = buildSignedRequest(FACEBOOK_PAYLOAD, APP_SECRET);

    const result = verifyAndDecodeSignedRequest(signedRequest, APP_SECRET);

    expect(result).not.toBeNull();
    expect(result!['user_id']).toBe('fb_user_123456');
    expect(result!['algorithm']).toBe('HMAC-SHA256');
  });
});

describe('Deletion status page — state determination', () => {
  it('renders "pending" state when a REQUEST log entry exists with no EXECUTE log', () => {
    const confirmationCode = 'confirm-abc-123';
    const logs: DeletionLogEntry[] = [
      {
        userId: 'user_1',
        action: 'REQUEST',
        additionalData: { source: 'facebook_callback', confirmation_code: confirmationCode },
      },
    ];

    const state = resolveDeletionStatusState(confirmationCode, logs);

    expect(state).toBe('pending');
  });

  it('renders "completed" state when an EXECUTE log exists for the same user', () => {
    const confirmationCode = 'confirm-def-456';
    const logs: DeletionLogEntry[] = [
      {
        userId: 'user_2',
        action: 'REQUEST',
        additionalData: { source: 'facebook_callback', confirmation_code: confirmationCode },
      },
      {
        userId: 'user_2',
        action: 'EXECUTE',
        additionalData: { processingMethod: 'supabase_pg_cron' },
      },
    ];

    const state = resolveDeletionStatusState(confirmationCode, logs);

    expect(state).toBe('completed');
  });

  it('renders "not-found" state when no log entry matches the confirmation_code', () => {
    const confirmationCode = 'nonexistent-code-999';
    const logs: DeletionLogEntry[] = [
      {
        userId: 'user_3',
        action: 'REQUEST',
        additionalData: { source: 'facebook_callback', confirmation_code: 'other-code' },
      },
    ];

    const state = resolveDeletionStatusState(confirmationCode, logs);

    expect(state).toBe('not-found');
  });
});
