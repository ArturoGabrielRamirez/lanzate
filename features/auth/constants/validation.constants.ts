/** Minimum number of characters required for a valid password. */
export const PASSWORD_MIN_LENGTH = 8;

/** Regex requiring at least one uppercase letter. */
export const PASSWORD_UPPERCASE_REGEX = /[A-Z]/;

/** Regex requiring at least one numeric digit. */
export const PASSWORD_NUMBER_REGEX = /[0-9]/;

/** Supabase Auth error code for "new password equals the old one" (ErrorCode in @supabase/auth-js, error-codes.ts). */
export const SUPABASE_SAME_PASSWORD_CODE = 'same_password';

/** Regex to match locale-prefixed paths (e.g., /es, /en/dashboard). */
export const LOCALE_PATH_REGEX = /^\/([a-z]{2})(\/.*)?$/;
