/**
 * Generate Username Utility
 *
 * Derives a base username from the local part of an email address
 * (everything before the @), sanitized to match the same format rules
 * enforced on manual username edits (usernameSchema: 3-30 chars,
 * [a-zA-Z0-9_] only — see features/user-profile/schemas/user-profile.schema.ts).
 *
 * This is only the BASE candidate — it does not guarantee uniqueness.
 * createUserService appends a random suffix on collision (DB unique
 * constraint on `username` is the source of truth, this just keeps the
 * common case clean and valid).
 *
 * @example
 * generateUsername('john.doe@example.com') // 'johndoe'
 * generateUsername('a@gmail.com')           // 'usera' (too short on its own)
 * generateUsername('+++@gmail.com')         // 'user' (nothing sanitizable left)
 */
import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants';

const MAX_BASE_LENGTH = 24; // leaves room for a random suffix within the 30-char limit

export function generateUsername(email: string): string {
  const localPart = email.split('@')[0];

  if (!localPart) {
    throw new Error(AUTH_ERROR_MESSAGES.INVALID_EMAIL);
  }

  const sanitized = localPart.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, MAX_BASE_LENGTH);

  // usernameSchema requires at least 3 characters
  return sanitized.length >= 3 ? sanitized : `user${sanitized}`;
}
