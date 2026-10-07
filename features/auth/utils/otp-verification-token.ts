/**
 * OTP Verification Token
 *
 * Issues and verifies a short-lived, HMAC-signed proof that a specific
 * email completed OTP verification. Used by the OAuth-only account-deletion
 * re-auth path (verifyOtpAction issues it, requestDeletionAction verifies it)
 * so the proof can't be replayed for a different account — unlike a static
 * sentinel value, the email is baked into the signature, and the caller
 * checks it against the current session's own authUser.email.
 */
import { createHmac, timingSafeEqual } from 'crypto';

const TOKEN_TTL_MS = 10 * 60 * 1000;

function sign(payload: string): string {
  const secret = process.env.OTP_VERIFICATION_SECRET;
  if (!secret) {
    throw new Error('OTP_VERIFICATION_SECRET is not configured');
  }
  return createHmac('sha256', secret).update(payload).digest('hex');
}

export function issueOtpVerificationToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = `${normalizedEmail}:${expiresAt}`;
  return `${payload}:${sign(payload)}`;
}

export function verifyOtpVerificationToken(token: string, expectedEmail: string): boolean {
  const parts = token.split(':');
  if (parts.length !== 3) return false;

  const [email, expiresAtRaw, signature] = parts;
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

  const expectedSignature = sign(`${email}:${expiresAtRaw}`);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);
  if (signatureBuffer.length !== expectedBuffer.length) return false;
  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) return false;

  return email === expectedEmail.trim().toLowerCase();
}
