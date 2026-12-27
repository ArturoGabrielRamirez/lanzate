import { type NextRequest, NextResponse } from 'next/server';

import { requireAuth } from '@/features/auth/utils';
import {
  OAUTH_PHOTO_ALLOWED_CONTENT_TYPES,
  OAUTH_PHOTO_FETCH_TIMEOUT_MS,
  OAUTH_PHOTO_MAX_BYTES,
  OAUTH_PHOTO_MAX_REDIRECTS,
} from '@/features/profile/constants';
import { isAllowedOauthPhotoUrl } from '@/features/profile/utils/is-allowed-oauth-photo-url';

const REDIRECT_STATUSES = [301, 302, 303, 307, 308];

/**
 * Fetches the photo following up to OAUTH_PHOTO_MAX_REDIRECTS redirects by
 * hand, validating the host of every hop before requesting it.
 */
async function fetchFinalResponse(initial: URL): Promise<Response> {
  let current = initial;

  for (let hop = 0; hop <= OAUTH_PHOTO_MAX_REDIRECTS; hop++) {
    const response = await fetch(current, {
      redirect: 'manual',
      headers: { Referer: '' },
      signal: AbortSignal.timeout(OAUTH_PHOTO_FETCH_TIMEOUT_MS),
    });

    if (!REDIRECT_STATUSES.includes(response.status)) return response;

    await response.body?.cancel();

    const location = response.headers.get('Location');
    if (!location || hop === OAUTH_PHOTO_MAX_REDIRECTS) {
      throw new Error('Bad redirect');
    }

    let next: URL;
    try {
      next = new URL(location, current);
    } catch {
      throw new Error('Bad redirect');
    }
    if (!isAllowedOauthPhotoUrl(next, { allowRedirectHosts: true })) {
      throw new Error('Redirect host not allowed');
    }
    current = next;
  }

  throw new Error('Too many redirects');
}

/**
 * GET /api/oauth-photo?src=<encoded-url>
 *
 * Server-side proxy for OAuth profile photos (Google, Facebook).
 * The browser cannot load lh3.googleusercontent.com directly because Google
 * blocks requests that carry a Referer from an unknown origin. Fetching
 * server-side (no Referer sent) bypasses the restriction.
 *
 * Requires a session, an allowed host, https, a max size and an image type.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth();
  } catch {
    return NextResponse.json({ error: 'Autenticación requerida' }, { status: 401 });
  }

  const src = req.nextUrl.searchParams.get('src');

  if (!src) {
    return NextResponse.json({ error: 'Missing src' }, { status: 400 });
  }

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
  }

  if (!isAllowedOauthPhotoUrl(url)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const response = await fetchFinalResponse(url);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`Upstream ${response.status}`);
    }

    const contentType = (response.headers.get('Content-Type') ?? '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    if (!OAUTH_PHOTO_ALLOWED_CONTENT_TYPES.includes(contentType)) {
      await response.body?.cancel();
      return NextResponse.json({ error: 'Unsupported media type' }, { status: 415 });
    }

    const tooLarge = () => NextResponse.json({ error: 'Image too large' }, { status: 413 });

    const declaredLength = Number(response.headers.get('Content-Length'));
    if (Number.isFinite(declaredLength) && declaredLength > OAUTH_PHOTO_MAX_BYTES) {
      await response.body?.cancel();
      return tooLarge();
    }

    if (!response.body) throw new Error('Empty body');

    // Content-Length can be missing or lie: count the bytes while streaming.
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > OAUTH_PHOTO_MAX_BYTES) {
        await reader.cancel();
        return tooLarge();
      }
      chunks.push(value);
    }

    const body = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }

    return new NextResponse(body, {
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch upstream image' }, { status: 502 });
  }
}
