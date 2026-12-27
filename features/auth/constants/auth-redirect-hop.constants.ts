/** One-hop cookie that breaks a /login?redirect= loop for a signed-in visitor (proxy). */
export const AUTH_REDIRECT_HOP_COOKIE = 'lz-auth-redirect-hop'; // same lz- prefix as lz-store-logout / lz-store-session-state

export const AUTH_REDIRECT_HOP_MAX_AGE_SECONDS = 30;

/**
 * Attributes for setting (and, with `maxAge: 0`, clearing) the one-hop cookie.
 * A function, not a module constant: `secure` is read on every call.
 */
export function getAuthRedirectHopCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: AUTH_REDIRECT_HOP_MAX_AGE_SECONDS,
  };
}
