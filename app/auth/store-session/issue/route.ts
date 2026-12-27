
import { issueStoreSessionService } from '@/features/auth/services/issue-store-session.service';
import { readStoreSessionRequestBase } from '@/features/auth/utils/store-session-request';
import {
  applyStoreSessionDecision,
  buildStoreSessionFallbackResponse,
  logStoreSessionHostMismatch,
} from '@/features/auth/utils/store-session-response';

import type { NextRequest } from 'next/server';

/**
 * Store session handoff, step 2 (in the root): with a session of the root,
 * hands over a sealed one-use code to the store. Host and origin come from the
 * headers, never from request.url. Never answers 400. See spec 4.2.
 */
export async function GET(request: NextRequest) {
  const base = readStoreSessionRequestBase(request.headers, request.url);
  logStoreSessionHostMismatch(base, request.url);

  try {
    const decision = await issueStoreSessionService({
      requestHost: base.host,
      query: Object.fromEntries(request.nextUrl.searchParams),
      now: Date.now(),
    });
    return applyStoreSessionDecision(decision, base.origin);
  } catch {
    console.error('[store-session] issue failed');
    return buildStoreSessionFallbackResponse(base.host, true);
  }
}
