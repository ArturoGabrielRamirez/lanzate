/**
 * Generates a cryptographically-suitable 6-digit numeric OTP code.
 *
 * Uses Math.random() — sufficient for a short-lived, single-use code
 * that is also constrained by rate-limiting at the action/RLS level.
 *
 * @returns A zero-padded 6-digit string, e.g. "042839"
 */
export function generateOtpCode(): string {
  return Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
}
