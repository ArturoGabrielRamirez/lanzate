
import { completeStoreSessionService } from '@/features/auth/services/complete-store-session.service';
import { readStoreSessionRequestBase } from '@/features/auth/utils/store-session-request';
import {
  applyStoreSessionDecision,
  buildStoreSessionFallbackResponse,
  getStoreSessionStateCookieName,
  logStoreSessionHostMismatch,
} from '@/features/auth/utils/store-session-response';

import type { NextRequest } from 'next/server';

/**
 * Store session handoff, step 3 (in the store): checks the sealed code against
 * the `state` cookie of this browser and redeems the token on the server, so
 * the session cookies are the store's own. Host and origin come from the
 * headers, never from request.url. Never answers 400. See spec 4.3.
 */
export async function GET(request: NextRequest) {
  const base = readStoreSessionRequestBase(request.headers, request.url);
  logStoreSessionHostMismatch(base, request.url);

  try {
    const decision = await completeStoreSessionService({
      requestHost: base.host,
      query: Object.fromEntries(request.nextUrl.searchParams),
      stateCookie: request.cookies.get(getStoreSessionStateCookieName(base.origin))?.value ?? null,
      now: Date.now(),
    });
    return applyStoreSessionDecision(decision, base.origin);
  } catch {
    console.error('[store-session] complete failed');
    return buildStoreSessionFallbackResponse(base.host);
  }
}
