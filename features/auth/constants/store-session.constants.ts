/**
 * Store Session Constants
 *
 * Values for the store session handoff (start -> issue -> complete), see
 * agent-os/specs/2026-11-26-store-session-handoff/spec.md 4.0.1.
 */

/** Routes of the three steps (no locale prefix) */
export const STORE_SESSION_START_ROUTE = '/auth/store-session/start';
export const STORE_SESSION_ISSUE_ROUTE = '/auth/store-session/issue';
export const STORE_SESSION_COMPLETE_ROUTE = '/auth/store-session/complete';

/** Life of the sealed code (ms) */
export const STORE_SESSION_CODE_TTL_MS = 60_000;

/** Life of the state cookie (seconds): enough to sign in or sign up and confirm the email in the same browser */
export const STORE_SESSION_STATE_TTL_S = 1800;

/**
 * Name of the state cookie. The __Host- prefix needs Secure, Path=/ and no
 * Domain, so nobody on another subdomain can plant it. It is only used over
 * https; local development (http) uses the plain name.
 */
export const STORE_SESSION_STATE_COOKIE = {
  secure: '__Host-lz-store-session-state',
  insecure: 'lz-store-session-state',
} as const;

/**
 * Name of the "signed out on purpose" mark: a cookie of the store host that
 * `handleStoreLogoutAction` leaves and `start` reads. Same __Host- rules as the
 * state cookie. Carries no data (value `1`).
 */
export const STORE_SESSION_LOGOUT_MARK_COOKIE = {
  secure: '__Host-lz-store-logout',
  insecure: 'lz-store-logout',
} as const;

/** Life of the logout mark (seconds): 7 days. Not a security control */
export const STORE_SESSION_LOGOUT_MARK_TTL_S = 604800;

/** Query param `start` adds to `issue` when the mark is set (the only accepted value is `1`) */
export const STORE_SESSION_CHOOSE_PARAM = 'choose';

/** Route (after the locale) of the "continue as" screen on the root */
export const STORE_SESSION_CONTINUE_ROUTE = '/store-session/continue';

/** Max length of the path to go back to */
export const STORE_SESSION_NEXT_MAX_LENGTH = 1024;

/** A secret shorter than this is treated as missing */
export const STORE_SESSION_SECRET_MIN_LENGTH = 32;

/** Window of the rate limits (ms) */
export const STORE_SESSION_RATE_WINDOW_MS = 3_600_000;

/** Per IP and per hour. `complete` has no limit of its own */
export const MAX_STORE_SESSION_STARTS_PER_IP = 60;

/** Per account and per hour (each one creates a token in Supabase) */
export const MAX_STORE_SESSION_ISSUES_PER_USER = 30;

/** Query param that carries the notice to the store */
export const STORE_SESSION_NOTICE_PARAM = 'auth_notice';

/** The only notice values accepted. `wait` = Supabase asked to wait before another link (429) */
export const STORE_SESSION_NOTICES = [
  'store_session_expired',
  'store_session_failed',
  'store_session_unavailable',
  'store_session_wait',
] as const;

/** HKDF `info` for the encryption key (versioned) */
export const STORE_SESSION_KEY_INFO = 'lanzate/store-session/code/v1';

/** Prefix and AAD of the sealed code format */
export const STORE_SESSION_CODE_PREFIX = 'v1.';
export const STORE_SESSION_CODE_AAD = 'store-session-code/v1';

/** Sealed code: IV and GCM tag lengths (bytes) and the base64url alphabet */
export const STORE_SESSION_CODE_IV_LENGTH = 12;
export const STORE_SESSION_CODE_TAG_LENGTH = 16;
export const STORE_SESSION_BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Max length of the sealed code. A `next` of 1024 characters that JSON escapes
 * (quotes) or that takes several UTF-8 bytes (ñ) seals to about 3200
 * characters, so the cap leaves room for it.
 */
export const STORE_SESSION_CODE_MAX_LENGTH = 4096;

/** Max length of a host name (DNS) */
export const STORE_HOST_MAX_LENGTH = 253;

/** Characters a store host can have (already lowercase) and the shape of its subdomain */
export const STORE_HOST_ALLOWED_CHARS_PATTERN = /^[a-z0-9.:-]+$/;
export const STORE_SUBDOMAIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Base64url of a SHA-256 (the `sh` param) */
export const STORE_SESSION_STATE_HASH_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Host used to resolve a path to check for `//` (never contacted) */
export const STORE_SESSION_NEXT_PROBE_ORIGIN = 'http://n.invalid';

/** `scope` of the rate limit counters in `public_rate_limits` (no migration: the column is a free string) */
export const STORE_SESSION_RATE_SCOPES = {
  start: 'store-session-start',
  issue: 'store-session-issue',
} as const;

/** Type used to redeem (and burn) the `hashed_token` of `generateLink` (checkpoint P-A: `magiclink` works) */
export const STORE_SESSION_OTP_TYPE = 'magiclink' as const;

/** Key of each notice under `storefront.sessionNotice` in the messages */
export const STORE_SESSION_NOTICE_MESSAGE_KEYS = {
  store_session_expired: 'expired',
  store_session_failed: 'failed',
  store_session_unavailable: 'unavailable',
  store_session_wait: 'wait',
} as const;
