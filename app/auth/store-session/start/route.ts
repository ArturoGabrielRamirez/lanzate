
import { startStoreSessionService } from '@/features/auth/services/start-store-session.service';
import { readStoreSessionRequestBase } from '@/features/auth/utils/store-session-request';
import {
  applyStoreSessionDecision,
  buildStoreSessionFallbackResponse,
  getStoreSessionLogoutMarkCookieName,
  logStoreSessionHostMismatch,
} from '@/features/auth/utils/store-session-response';

import type { NextRequest } from 'next/server';

/**
 * Store session handoff, step 1 (in the store): saves a `state` in a cookie of
 * the store and sends the browser to `issue` in the root. Host and origin come
 * from the headers, never from request.url. Never answers 400. See spec 4.1.
 */
export async function GET(request: NextRequest) {
  const base = readStoreSessionRequestBase(request.headers, request.url);
  logStoreSessionHostMismatch(base, request.url);

  try {
    const decision = await startStoreSessionService({
      requestHost: base.host,
      requestOrigin: base.origin,
      query: Object.fromEntries(request.nextUrl.searchParams),
      now: Date.now(),
      logoutMark: request.cookies.get(getStoreSessionLogoutMarkCookieName(base.origin))?.value === '1',
    });
    return applyStoreSessionDecision(decision, base.origin);
  } catch {
    console.error('[store-session] start failed');
    return buildStoreSessionFallbackResponse(base.host);
  }
}
