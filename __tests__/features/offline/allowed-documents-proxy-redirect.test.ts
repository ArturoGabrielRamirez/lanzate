/**
 * Allowed offline pages vs the proxy (regression of contrast A-m3, stage 4)
 *
 * `isCacheableDocumentResponse` saves any plain `200 text/html` answer. That is only safe while the proxy REDIRECTS
 * (307 to /login) an unauthenticated request to a private page and never REWRITES it to the login page with a 200:
 * a rewrite would be saved as the POS (or the dashboard) of whoever asked. This pins that assumption with the real
 * `proxy` for every page the worker is allowed to save, and that the redirect it answers is never cacheable.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { NextRequest } from 'next/server';

import { ALLOWED_DOCUMENT_PATTERNS } from '@/features/offline/constants/offline.constants';
import { isAllowedDocumentPath, isCacheableDocumentResponse } from '@/features/offline/utils/sw-routing';

let mockIsAuthenticated = false;

mock.module('@/features/auth/utils/supabaseProxy', () => ({
  hasValidSession: mock(async () => mockIsAuthenticated),
  createProxySupabaseClient: mock(() => ({})),
}));
mock.module('@/lib/supabase/proxy', () => ({
  updateSession: mock(async (request: NextRequest, response?: Response) => {
    const { NextResponse } = await import('next/server');
    return response || NextResponse.next({ request });
  }),
}));

const { proxy } = await import('@/proxy');

const ALLOWED_PAGES = ['/dashboard', '/new-sale', '/stores/tienda-1/operations', '/stores/tienda-1'];
const LOCALES = ['es', 'en'];
const paths = LOCALES.flatMap((locale) => ALLOWED_PAGES.map((page) => `/${locale}${page}`));

function request(pathname: string) {
  const url = new URL(`http://localhost:3000${pathname}`);

  return new NextRequest(url, { headers: { host: url.host } });
}

beforeEach(() => {
  mockIsAuthenticated = false;
});

describe('every page the worker may save is one the proxy protects with a redirect', () => {
  it('the list under test is exactly what the allowed patterns accept (a new pattern needs a line here)', () => {
    expect(ALLOWED_DOCUMENT_PATTERNS).toHaveLength(ALLOWED_PAGES.length);

    for (const page of ALLOWED_PAGES) {
      expect(isAllowedDocumentPath(page)).toBe(true);
    }
  });

  it.each(paths)('unauthenticated %s: a redirect to /login, never a rewrite and never a 200', async (pathname) => {
    const response = await proxy(request(pathname));

    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(response.status).toBeLessThan(400);
    expect(response.headers.get('location')).toContain('/login');
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it.each(paths)('the redirect for %s is not cacheable, followed (redirected) or not (opaqueredirect)', async (pathname) => {
    const response = await proxy(request(pathname));
    const followed = { status: 200, type: 'basic', redirected: true, headers: new Headers({ 'content-type': 'text/html' }) };
    const manual = { status: 0, type: 'opaqueredirect', redirected: false, headers: response.headers };

    expect(isCacheableDocumentResponse(followed)).toBe(false);
    expect(isCacheableDocumentResponse(manual)).toBe(false);
  });

  it('the assumption itself: only a plain 200 HTML answer is cacheable', () => {
    const html = new Headers({ 'content-type': 'text/html; charset=utf-8' });

    expect(isCacheableDocumentResponse({ status: 200, type: 'basic', redirected: false, headers: html })).toBe(true);
    expect(isCacheableDocumentResponse({ status: 307, type: 'basic', redirected: false, headers: html })).toBe(false);
    expect(isCacheableDocumentResponse({ status: 200, type: 'basic', redirected: false, headers: new Headers() })).toBe(false);
  });
});
