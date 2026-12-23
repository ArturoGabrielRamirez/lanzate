/**
 * Route Constants
 *
 * Defines route paths and categories for authentication-based route protection.
 * Used by the Next.js proxy and route guard utilities.
 */

/**
 * Routes that require authentication
 * Users must be logged in to access these routes
 *
 * Must mirror every top-level route under app/[locale]/(private)/ — that
 * layout enforces its own requireAuth() independently of this list, so a
 * route missing here doesn't let anyone in unauthenticated, it just skips
 * the fast edge-level redirect in proxy.ts and falls through to the slower
 * per-request DB check in the layout instead (docs/account-create.md
 * hallazgo 13).
 */
export const PROTECTED_ROUTES = ['/dashboard', '/profile', '/stores', '/new-sale', '/reply', '/legal'];

/**
 * Routes that are only for unauthenticated users
 * Authenticated users will be redirected away from these routes
 */
export const AUTH_ROUTES = ['/login', '/signup'];

/**
 * Routes that are accessible to everyone
 * No authentication required
 */
export const PUBLIC_ROUTES = [
  '/',
  '/about',
  '/team',
  '/help',
  '/terms-and-conditions',
  '/privacy-policy',
  '/cookies',
  '/reset-password',
];

/** Named route constants for use in revalidatePath, redirects, and route guards. */
export const AUTH_LOGIN_ROUTE = '/login';
export const AUTH_DASHBOARD_ROUTE = '/dashboard';
export const AUTH_PROFILE_ROUTE = '/profile';
export const AUTH_RESET_PASSWORD_UPDATE_ROUTE = '/reset-password/update';
/** Where the reset-password email lands: verifies the link and sends the user to the update page. */
export const AUTH_CONFIRM_ROUTE = '/auth/confirm';
export const AUTH_RESET_PASSWORD_CONFIRMATION_ROUTE = '/reset-password/confirmation';

/** Longest path (with its query) the proxy puts in the login `redirect` param. */
export const LOGIN_REDIRECT_MAX_LENGTH = 1024;

/** Origin of the app when NEXT_PUBLIC_APP_URL is not set */
export const DEFAULT_APP_URL = 'https://lanzate.app';
