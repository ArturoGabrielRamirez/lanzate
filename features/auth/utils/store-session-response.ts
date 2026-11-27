import { NextResponse } from 'next/server';

import {
  STORE_SESSION_STATE_COOKIE,
  STORE_SESSION_STATE_TTL_S,
} from '@/features/auth/constants/store-session.constants';
import type { StoreSessionDecision, StoreSessionRequestBase } from '@/features/auth/types/store-session.types';
import { parseStoreHost } from '@/features/auth/utils/store-session-host';
import {
  buildRootHomeUrl,
  buildStoreHomeUrl,
  getStoreSessionAppOrigin,
} from '@/features/auth/utils/store-session-urls';
import { routing } from '@/i18n/routing';

/** The state cookie is __Host- prefixed (and Secure) only over https; plain over http (local development) */
export function isSecureStoreSessionOrigin(origin: string): boolean {
  return origin.startsWith('https://');
}

export function getStoreSessionStateCookieName(origin: string): string {
  return isSecureStoreSessionOrigin(origin) ? STORE_SESSION_STATE_COOKIE.secure : STORE_SESSION_STATE_COOKIE.insecure;
}

/**
 * Diagnostic only (spec 4.0.8): logs the two hosts when request.url and the
 * headers disagree. Never the query, the code, the state or the token.
 */
export function logStoreSessionHostMismatch(base: StoreSessionRequestBase, requestUrl: string): void {
  if (!base.headerMismatch) return;
  let urlHost = '';
  try {
    urlHost = new URL(requestUrl).host;
  } catch {
    urlHost = '';
  }
  console.error(`[store-session] host mismatch url=${urlHost} header=${base.host}`);
}

function withSafeHeaders(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

/**
 * Applies a decision of a store session service: redirect (a relative
 * `location` resolves against the app root, never against request.url), the
 * state cookie when the decision sets it, its deletion only when the decision
 * clears it, and the no-store / no-referrer headers. Never a 400.
 */
export function applyStoreSessionDecision(decision: StoreSessionDecision, requestOrigin: string): NextResponse {
  const response = withSafeHeaders(
    NextResponse.redirect(new URL(decision.location, getStoreSessionAppOrigin())),
  );

  const cookieName = getStoreSessionStateCookieName(requestOrigin);
  const secure = isSecureStoreSessionOrigin(requestOrigin);

  if (decision.setStateCookie) {
    response.cookies.set(cookieName, decision.setStateCookie, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: STORE_SESSION_STATE_TTL_S,
      secure,
    });
  } else if (decision.clearStateCookie) {
    response.cookies.set(cookieName, '', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      secure,
    });
  }

  return response;
}

/**
 * Safe exit when a step throws: home of the store with the `failed` notice when
 * the request host is a store (the `rootOnly` steps always go to the root home),
 * the root home otherwise. A plain redirect, no cookie changes.
 */
export function buildStoreSessionFallbackResponse(requestHost: string, rootOnly = false): NextResponse {
  const store = rootOnly ? null : parseStoreHost(requestHost);
  const location = store
    ? buildStoreHomeUrl(store.origin, routing.defaultLocale, 'store_session_failed')
    : buildRootHomeUrl(routing.defaultLocale);
  return withSafeHeaders(NextResponse.redirect(new URL(location, getStoreSessionAppOrigin())));
}
