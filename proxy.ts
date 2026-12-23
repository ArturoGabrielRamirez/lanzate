import { type NextRequest, NextResponse } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';

import {
  AUTH_REDIRECT_HOP_COOKIE,
  getAuthRedirectHopCookieOptions,
} from '@/features/auth/constants/auth-redirect-hop.constants';
import { buildLoginRedirectValue } from '@/features/auth/utils/build-login-redirect';
import { isAllowedDuringPendingDeletion } from '@/features/auth/utils/deletionGate';
import { resolveSignedInAuthRedirect } from '@/features/auth/utils/resolve-signed-in-auth-redirect';
import {
  isProtectedRoute,
  isAuthRoute,
  getPathnameWithoutLocale,
} from '@/features/auth/utils/routeGuards';
import { hasValidSession } from '@/features/auth/utils/supabaseProxy';
import {
  extractSubdomain,
  getForeignStoreRedirectPath,
  shouldExcludeFromSubdomainRouting,
} from '@/features/subdomain/utils';
import { routing } from '@/i18n/routing';
import { updateSession } from '@/lib/supabase/proxy';

/**
 * Next.js Proxy (formerly called middleware) for internationalization,
 * authentication, and subdomain routing.
 *
 * This proxy runs on every request (except excluded routes via matcher) and:
 * 1. Handles subdomain detection: on a store host, /s/<other store> redirects to
 *    the own store root; everything else is rewritten to /s/[subdomain] routes
 * 2. Handles locale detection and routing via next-intl
 * 3. Refreshes the Supabase authentication session
 * 4. Protects routes based on authentication status
 * 5. Redirects authenticated users away from login/signup: to the accepted
 *    ?redirect= target (never another auth route) or to /dashboard; a 30 s
 *    one-hop cookie (lz-auth-redirect-hop) breaks page <-> /login loops
 * 6. Redirects unauthenticated users away from protected routes, to
 *    /login?redirect=<path without locale, with the page's own query>
 *
 * The proxy chains multiple middleware functions:
 * 1. Subdomain detection and rewriting
 * 2. next-intl middleware for locale handling
 * 3. Supabase middleware for session management
 * 4. Route protection logic based on authentication state
 *
 * @param request - The incoming Next.js request
 * @returns A response with updated locale routing, authentication cookies, and redirects
 */
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Step 0: Check for subdomain and handle storefront routing
  const subdomain = extractSubdomain(request);

  // A store host never serves another store: /s/<other> and /xx/s/<other> go to
  // the own store root (/<locale>), which the rewrite below then serves (no loop).
  if (subdomain) {
    const ownRoot = getForeignStoreRedirectPath(pathname, subdomain);
    if (ownRoot) {
      const url = request.nextUrl.clone();
      url.pathname = ownRoot;
      url.search = ''; // the query of another store's page means nothing here
      return NextResponse.redirect(url);
    }
  }

  if (subdomain && !shouldExcludeFromSubdomainRouting(pathname)) {
    // Get locale from pathname or use default
    const localeMatch = pathname.match(/^\/([a-z]{2})(\/.*)?$/);
    const locale = localeMatch ? localeMatch[1] : routing.defaultLocale;
    const pathWithoutLocale = localeMatch ? (localeMatch[2] || '/') : pathname;

    // Rewrite to storefront route: /s/[subdomain]/[path]
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/s/${subdomain}${pathWithoutLocale}`;
    
    // Create rewrite response
    const rewriteResponse = NextResponse.rewrite(url);

    // Still need to update Supabase session on rewritten requests
    return await updateSession(request, rewriteResponse);
  }

  // Step 1: Handle internationalization routing
  const handleI18nRouting = createIntlMiddleware(routing);
  const intlResponse = handleI18nRouting(request);

  // Step 2: Update Supabase session
  // We need to update the session on the response from the intl middleware
  const sessionResponse = await updateSession(request, intlResponse);

  // Step 3: Route protection based on authentication
  const pathnameWithoutLocale = getPathnameWithoutLocale(pathname);

  // Check authentication status (optimistic check)
  const isAuthenticated = await hasValidSession(request);

  // Get the current locale from the pathname or use default
  const localeMatch = pathname.match(/^\/([a-z]{2})\//);
  const locale = localeMatch ? localeMatch[1] : routing.defaultLocale;

  // Redirect authenticated users away from auth pages
  // (before the deletion gate, which then applies on the next request)
  if (isAuthenticated && isAuthRoute(pathnameWithoutLocale)) {
    const hopCookie = request.cookies.get(AUTH_REDIRECT_HOP_COOKIE)?.value === '1';
    // Second hop in a row (page -> /login?redirect -> page -> /login?redirect): the proxy
    // only sees the JWT, so a page that rejects the session sends the visitor back here.
    // The one-hop cookie breaks that loop.
    const target = hopCookie
      ? null
      : resolveSignedInAuthRedirect(request.nextUrl.searchParams.get('redirect'));

    if (target) {
      const destination = target.kind === 'url'
        ? new URL(target.value)
        : new URL(
          `/${locale}${target.pathname === '/' ? '' : target.pathname}${target.search}${target.hash}`,
          request.nextUrl.origin,
        );
      const response = NextResponse.redirect(destination);
      // Only for this same host: a cookie here is never read back from another store's
      // host, and would only swallow a legit redirect later.
      if (destination.host === request.nextUrl.host) {
        response.cookies.set(AUTH_REDIRECT_HOP_COOKIE, '1', getAuthRedirectHopCookieOptions());
      }
      return response;
    }

    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/dashboard`; // query kept as today
    const response = NextResponse.redirect(url);
    if (hopCookie) {
      response.cookies.set(AUTH_REDIRECT_HOP_COOKIE, '', { ...getAuthRedirectHopCookieOptions(), maxAge: 0 });
    }
    return response;
  }

  // Deletion gate: redirect users with pending deletion to /profile/danger
  // on every protected route except danger itself and the order-management
  // routes carved out by isAllowedDuringPendingDeletion (checked per-request
  // by proxy, not layout — layouts don't re-run on client-side navigation
  // in the same group)
  if (isAuthenticated && isProtectedRoute(pathnameWithoutLocale)) {
    const deletionCookie = request.cookies.get('deletion_pending');
    if (deletionCookie?.value === '1' && !isAllowedDuringPendingDeletion(pathnameWithoutLocale)) {
      const url = request.nextUrl.clone();
      url.pathname = `/${locale}/profile/danger`;
      return NextResponse.redirect(url);
    }
  }

  // Redirect unauthenticated users away from protected routes
  if (!isAuthenticated && isProtectedRoute(pathnameWithoutLocale)) {
    const url = request.nextUrl.clone();
    // Nothing of the original address travels as a login param (message, error...)
    url.search = '';
    url.pathname = `/${locale}/login`;
    // `redirect` is the param the login page, Google/Facebook and the callback read.
    // It carries the path without locale (the login form's router adds it back) and
    // the requested page's own query, so the visitor lands exactly where they were.
    const redirect = buildLoginRedirectValue(pathnameWithoutLocale, request.nextUrl.search);
    if (redirect) url.searchParams.set('redirect', redirect);
    return NextResponse.redirect(url);
  }

  // Inject x-pathname into forwarded request headers so server components
  // can detect the current path via headers() — used by the private layout
  // to prevent a redirect loop on the /accept-terms page.
  // Skip for redirects (e.g. intl locale redirect from / to /es/).
  if (sessionResponse.headers.get('location')) {
    return sessionResponse;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  // Preserve forwarded request headers from intl middleware (e.g. x-next-intl-locale)
  // so server components receive the correct locale via headers().
  // Next.js encodes forwarded headers as x-middleware-request-<name> on the response.
  sessionResponse.headers.forEach((value, key) => {
    if (key.startsWith('x-middleware-request-')) {
      requestHeaders.set(key.slice('x-middleware-request-'.length), value);
    }
  });

  const finalResponse = NextResponse.next({ request: { headers: requestHeaders } });
  sessionResponse.cookies.getAll().forEach((cookie) => {
    finalResponse.cookies.set(cookie);
  });
  return finalResponse;
}

/**
 * Matcher configuration to control which routes the proxy runs on.
 *
 * Excludes:
 * - /_next/static (Next.js static files)
 * - /_next/image (Next.js image optimization)
 * - /favicon.ico (favicon)
 * - /api/* (API routes)
 * - /auth/callback (OAuth callback - needs special handling)
 * - /auth/confirm (password-reset email link - verified on the server, then redirects with the locale)
 * - /auth/store-session (store session handoff routes: no locale, no rewrite, no intl redirect)
 * - /sw.js and /manifest.webmanifest (PWA files: no locale redirect, no auth)
 * - Static file extensions (.svg, .png, .jpg, .jpeg, .gif, .webp)
 *
 * Including all other routes ensures locale routing, authentication state,
 * subdomain routing, and route protection are always enforced.
 */
export const config = {
  matcher: [
    // Match all routes except static files, API routes, and Next.js internals
    '/((?!api|_next/static|_next/image|favicon.ico|auth/callback|auth/confirm|auth/store-session|sw\\.js|manifest\\.webmanifest|.*\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
