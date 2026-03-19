/**
 * Email Change Feature Constants
 *
 * Shared timing constants used across the email change flow:
 * server actions, API routes, and client components.
 */

/** Seconds the resend button stays disabled after sending emails. */
export const RESEND_COOLDOWN_S = 60;

/** Milliseconds between automatic status poll requests. */
export const POLL_INTERVAL_MS = 5_000;

/** Milliseconds to show the completion animation before refreshing the page. */
export const COMPLETION_DELAY_MS = 1_500;

/** Milliseconds until an email change request expires (1 hour). */
export const EMAIL_CHANGE_EXPIRY_MS = 60 * 60 * 1_000;
