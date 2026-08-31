import { NextRequest, NextResponse } from 'next/server';

// Only proxy known OAuth profile photo CDNs — limits blast radius if someone discovers this endpoint.
const ALLOWED_HOSTS = [
  'lh3.googleusercontent.com',          // Google
  'platform-lookaside.fbsbx.com',       // Facebook (avatar CDN)
  'graph.facebook.com',                 // Facebook Graph API photos
];

/**
 * GET /api/oauth-photo?src=<encoded-url>
 *
 * Server-side proxy for Google OAuth profile photos.
 * The browser cannot load lh3.googleusercontent.com directly because Google
 * blocks requests that carry a Referer from an unknown origin. Fetching
 * server-side (no Referer sent) bypasses the restriction.
 */
export async function GET(req: NextRequest) {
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

  if (!ALLOWED_HOSTS.includes(url.hostname)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const response = await fetch(src, { headers: { Referer: '' } });
    if (!response.ok) throw new Error(`Upstream ${response.status}`);

    const buffer = await response.arrayBuffer();
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': response.headers.get('Content-Type') ?? 'image/jpeg',
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch upstream image' }, { status: 502 });
  }
}
