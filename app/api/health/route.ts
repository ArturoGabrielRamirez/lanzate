/**
 * Connectivity check (offline spec 4.10). Answers 204 with no body and no database access, so a ping only measures
 * whether the server can be reached. `no-store` keeps any cache (browser, CDN, service worker) from answering for it.
 * The service worker does not intercept `/api/*` and `proxy.ts` excludes it.
 */
// Never prerendered at build: a static 204 would be answered by the CDN even when the app server is down.
export const dynamic = 'force-dynamic'

const HEADERS = { 'Cache-Control': 'no-store' }

export function GET() {
  return new Response(null, { status: 204, headers: HEADERS })
}

export function HEAD() {
  return new Response(null, { status: 204, headers: HEADERS })
}
