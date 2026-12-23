/**
 * Proxy Tests
 *
 * These tests verify that the Next.js proxy (middleware) correctly handles
 * authentication-based route protection and redirects.
 *
 * Tests cover:
 * - Unauthenticated user redirect to /login for protected routes
 * - Authenticated user redirect from /login to /dashboard
 * - Authenticated user redirect from /signup to /dashboard
 * - Protected route access with valid session
 */

import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test';
import { NextRequest } from 'next/server';

// Mock session state
let mockIsAuthenticated = false;

// Mock the hasValidSession function
mock.module('@/features/auth/utils/supabaseProxy', () => ({
  hasValidSession: mock(async () => mockIsAuthenticated),
  createProxySupabaseClient: mock(() => ({})),
}));

// Mock the updateSession to pass through
mock.module('@/lib/supabase/proxy', () => ({
  updateSession: mock(async (request: NextRequest, response?: Response) => {
    const { NextResponse } = await import('next/server');
    return response || NextResponse.next({ request });
  }),
}));

// Import proxy after mocks are set up
const { proxy } = await import('@/proxy');

// Helper to create a mock NextRequest
function createMockRequest(url: string) {
  return new NextRequest(new URL(url), { headers: { host: new URL(url).host } });
}

// Helper to check if response is a redirect
function isRedirect(response: Response): boolean {
  return response.status >= 300 && response.status < 400;
}

// Helper to get redirect location
function getRedirectLocation(response: Response): string | null {
  return response.headers.get('location');
}

describe('Proxy - Route Protection', () => {
  beforeEach(() => {
    // Reset mock state before each test
    mockIsAuthenticated = false;
  });

  it('should redirect unauthenticated user from /dashboard to /login', async () => {
    mockIsAuthenticated = false;

    const request = createMockRequest('http://localhost:3000/en/dashboard');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(true);
    const location = getRedirectLocation(response);
    expect(location).toContain('/login');
  });

  it('should redirect unauthenticated user from /profile to /login', async () => {
    mockIsAuthenticated = false;

    const request = createMockRequest('http://localhost:3000/en/profile');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(true);
    const location = getRedirectLocation(response);
    expect(location).toContain('/login');
  });

  it('should redirect authenticated user from /login to /dashboard', async () => {
    mockIsAuthenticated = true;

    const request = createMockRequest('http://localhost:3000/en/login');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(true);
    const location = getRedirectLocation(response);
    expect(location).toContain('/dashboard');
  });

  it('should redirect authenticated user from /signup to /dashboard', async () => {
    mockIsAuthenticated = true;

    const request = createMockRequest('http://localhost:3000/en/signup');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(true);
    const location = getRedirectLocation(response);
    expect(location).toContain('/dashboard');
  });

  it('should allow authenticated user to access /dashboard', async () => {
    mockIsAuthenticated = true;

    const request = createMockRequest('http://localhost:3000/en/dashboard');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(false);
    expect(response.status).toBe(200);
  });

  it('should allow authenticated user to access /profile', async () => {
    mockIsAuthenticated = true;

    const request = createMockRequest('http://localhost:3000/en/profile');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(false);
    expect(response.status).toBe(200);
  });

  it('should allow unauthenticated user to access public landing page', async () => {
    mockIsAuthenticated = false;

    const request = createMockRequest('http://localhost:3000/en');
    const response = await proxy(request);

    expect(isRedirect(response)).toBe(false);
    expect(response.status).toBe(200);
  });
});

describe('Proxy - login redirect param', () => {
  beforeEach(() => {
    mockIsAuthenticated = false;
  });

  function getLoginUrl(response: Response): URL {
    const location = getRedirectLocation(response);
    expect(location).not.toBeNull();
    return new URL(location as string);
  }

  it('redirects to /<locale>/login?redirect=<path without locale> and nothing else', async () => {
    const response = await proxy(createMockRequest('http://localhost:3000/en/dashboard'));

    expect(isRedirect(response)).toBe(true);
    expect(getRedirectLocation(response)).toContain('/en/login?redirect=%2Fdashboard');
    const login = getLoginUrl(response);
    expect(login.pathname).toBe('/en/login');
    expect(login.searchParams.get('redirect')).toBe('/dashboard');
    expect([...login.searchParams.keys()]).toEqual(['redirect']);
  });

  it('never writes callbackUrl', async () => {
    const response = await proxy(
      createMockRequest('http://localhost:3000/es/dashboard/stores?tab=2'),
    );

    expect(getRedirectLocation(response)).not.toContain('callbackUrl');
  });

  it('keeps the locale of the request on the login path and out of the value', async () => {
    const es = getLoginUrl(await proxy(createMockRequest('http://localhost:3000/es/profile')));
    expect(es.pathname).toBe('/es/login');
    expect(es.searchParams.get('redirect')).toBe('/profile');

    const en = getLoginUrl(await proxy(createMockRequest('http://localhost:3000/en/profile')));
    expect(en.pathname).toBe('/en/login');
    expect(en.searchParams.get('redirect')).toBe('/profile');
  });

  it('carries the query of the requested page inside the value', async () => {
    const response = await proxy(
      createMockRequest('http://localhost:3000/en/dashboard/stores?tab=2'),
    );

    expect(getRedirectLocation(response)).toContain('redirect=%2Fdashboard%2Fstores%3Ftab%3D2');
    const login = getLoginUrl(response);
    expect(login.searchParams.get('redirect')).toBe('/dashboard/stores?tab=2');
    expect([...login.searchParams.keys()]).toEqual(['redirect']);
  });

  it('does not turn the original query into login params (message, error...)', async () => {
    const response = await proxy(
      createMockRequest('http://localhost:3000/es/dashboard/stores?tab=2&message=x&error=y'),
    );

    const login = getLoginUrl(response);
    expect([...login.searchParams.keys()]).toEqual(['redirect']);
    expect(login.searchParams.get('message')).toBeNull();
    expect(login.searchParams.get('error')).toBeNull();
    expect(login.searchParams.get('redirect')).toBe('/dashboard/stores?tab=2&message=x&error=y');
  });

  it('keeps a percent-encoded query intact inside the value', async () => {
    const response = await proxy(createMockRequest('http://localhost:3000/es/dashboard?q=100%25'));

    expect(getLoginUrl(response).searchParams.get('redirect')).toBe('/dashboard?q=100%25');
  });

  it('adds no redirect when the path alone is over the limit', async () => {
    const longPath = `/en/dashboard/${'a'.repeat(1100)}`;
    const response = await proxy(createMockRequest(`http://localhost:3000${longPath}`));

    expect(isRedirect(response)).toBe(true);
    const login = getLoginUrl(response);
    expect(login.pathname).toBe('/en/login');
    expect(login.searchParams.has('redirect')).toBe(false);
  });

  it('falls back to the path alone when path + query is over the limit', async () => {
    const response = await proxy(
      createMockRequest(`http://localhost:3000/en/dashboard?q=${'x'.repeat(1100)}`),
    );

    expect(getLoginUrl(response).searchParams.get('redirect')).toBe('/dashboard');
  });

  it('does not redirect to login for a public route', async () => {
    const response = await proxy(createMockRequest('http://localhost:3000/en'));

    expect(isRedirect(response)).toBe(false);
  });
});

describe('Proxy - foreign store redirect on a store host', () => {
  const STORE_HOST = 'lo-de-mauri.localhost:3000';

  beforeEach(() => {
    mockIsAuthenticated = false;
  });

  // The request URL carries the host so nextUrl.clone() keeps it; the host header drives extractSubdomain
  function storeRequest(pathAndQuery: string, host = STORE_HOST) {
    return new NextRequest(new URL(`http://${host}${pathAndQuery}`), { headers: { host } });
  }

  it('/en/s/test redirects (307) to /en of the same host, without query', async () => {
    const response = await proxy(storeRequest('/en/s/test?x=1'));

    expect(response.status).toBe(307);
    const location = new URL(getRedirectLocation(response) as string);
    expect(location.host).toBe(STORE_HOST);
    expect(location.pathname).toBe('/en');
    expect(location.search).toBe('');
  });

  it('/s/test redirects to /es', async () => {
    const response = await proxy(storeRequest('/s/test'));

    expect(response.status).toBe(307);
    const location = new URL(getRedirectLocation(response) as string);
    expect(location.pathname).toBe('/es');
    expect(location.host).toBe(STORE_HOST);
  });

  it('/en/s/lo-de-mauri (own store) is not a redirect', async () => {
    const response = await proxy(storeRequest('/en/s/lo-de-mauri'));

    expect(isRedirect(response)).toBe(false);
  });

  it('/s/Lo-De-Mauri (own store, other case) is not a foreign-store redirect', async () => {
    const response = await proxy(storeRequest('/en/s/Lo-De-Mauri'));

    expect(isRedirect(response)).toBe(false);
  });

  it('the same /en/s/test on localhost:3000 (route mode) is not a redirect', async () => {
    const response = await proxy(storeRequest('/en/s/test', 'localhost:3000'));

    expect(isRedirect(response)).toBe(false);
  });

  it('the destination does not redirect again (no loop) and is rewritten to the own store', async () => {
    for (const [path, dest] of [
      ['/en/s/test', '/en'],
      ['/s/test', '/es'],
    ]) {
      const first = await proxy(storeRequest(path));
      expect(new URL(getRedirectLocation(first) as string).pathname).toBe(dest);

      const second = await proxy(storeRequest(dest));
      expect(isRedirect(second)).toBe(false);
      expect(second.headers.get('x-middleware-rewrite')).toContain(`${dest}/s/lo-de-mauri`);
    }
  });

  it('no destination leaves the same host (no open redirect)', async () => {
    const paths = [
      '/s/test',
      '/en/s/test?next=https://evil.com',
      '/s//evil.com',
      '/s/%2F%2Fevil.com',
      '/ab/s/x',
      '/s/%ZZ',
      '/es/s/https:%2F%2Fevil.com',
    ];
    for (const path of paths) {
      const response = await proxy(storeRequest(path));
      if (!isRedirect(response)) continue;
      const location = new URL(getRedirectLocation(response) as string);
      expect(location.host).toBe(STORE_HOST);
      expect(['/es', '/en']).toContain(location.pathname);
      expect(location.search).toBe('');
    }
  });
});

describe('Proxy - signed-in visitor on /login or /signup', () => {
  const HOP = 'lz-auth-redirect-hop';
  const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

  beforeEach(() => {
    mockIsAuthenticated = true;
    // resolveAuthRedirect reads the app address when called; .env may differ
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
  });

  afterEach(() => {
    if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  });

  // createMockRequest only passes host; these tests also need a cookie header
  function requestWith(url: string, cookie?: string) {
    const headers: Record<string, string> = { host: new URL(url).host };
    if (cookie) headers.cookie = cookie;
    return new NextRequest(new URL(url), { headers });
  }

  function loginUrl(locale: string, redirect?: string, page = 'login', host = 'localhost:3000') {
    const query = redirect === undefined ? '' : `?redirect=${encodeURIComponent(redirect)}`;
    return `http://${host}/${locale}/${page}${query}`;
  }

  function location(response: Response): URL {
    const value = getRedirectLocation(response);
    expect(value).not.toBeNull();
    return new URL(value as string);
  }

  function hopCookie(response: Response) {
    return (response as unknown as { cookies: { get(name: string): Record<string, unknown> | undefined } }).cookies.get(HOP);
  }

  describe('destination', () => {
    it('/es/login?redirect=<path with query> goes to that path with its query, same locale', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/dashboard/stores?tab=2')));

      expect(isRedirect(response)).toBe(true);
      const dest = location(response);
      expect(dest.host).toBe('localhost:3000');
      expect(dest.pathname).toBe('/es/dashboard/stores');
      expect(dest.search).toBe('?tab=2');
    });

    it('/en/signup?redirect=/profile goes to /en/profile (no /en/en)', async () => {
      const response = await proxy(requestWith(loginUrl('en', '/profile', 'signup')));

      expect(location(response).pathname).toBe('/en/profile');
    });

    it('keeps the hash of the destination', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/dashboard/stores?tab=2#top')));

      const dest = location(response);
      expect(dest.pathname).toBe('/es/dashboard/stores');
      expect(dest.search).toBe('?tab=2');
      expect(dest.hash).toBe('#top');
    });

    it('redirect=/ goes to /es without a double slash', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/')));

      expect(location(response).pathname).toBe('/es');
      expect(getRedirectLocation(response)).toBe('http://localhost:3000/es');
    });

    it('a full address of the same host goes there as it is', async () => {
      const response = await proxy(requestWith(loginUrl('es', 'http://localhost:3000/es/profile')));

      expect(getRedirectLocation(response)).toBe('http://localhost:3000/es/profile');
    });

    it('a store address goes to that store (other host)', async () => {
      const response = await proxy(requestWith(loginUrl('es', 'http://test.localhost:3000/es')));

      const dest = location(response);
      expect(dest.host).toBe('test.localhost:3000');
      expect(dest.pathname).toBe('/es');
    });
  });

  describe('fallback to /dashboard', () => {
    const unsafe: Array<[string, string | undefined]> = [
      ['/login', '/login'],
      ['/signup', '/signup'],
      ['/LOGIN', '/LOGIN'],
      ['/es/login', '/es/login'],
      ['//evil.com', '//evil.com'],
      ['https://evil.com', 'https://evil.com'],
      ['empty', ''],
      ['absent', undefined],
    ];

    for (const [label, redirect] of unsafe) {
      it(`redirect=${label} goes to /es/dashboard, no cookie`, async () => {
        const response = await proxy(requestWith(loginUrl('es', redirect)));

        expect(isRedirect(response)).toBe(true);
        const dest = location(response);
        expect(dest.host).toBe('localhost:3000');
        expect(dest.pathname).toBe('/es/dashboard');
        expect(hopCookie(response)).toBeUndefined();
        expect(response.headers.get('set-cookie')).toBeNull();
      });
    }

    it('keeps the query as it is today (the invalid redirect is not cleaned, D4)', async () => {
      const response = await proxy(requestWith(loginUrl('es', '//evil.com')));

      const dest = location(response);
      expect(dest.pathname).toBe('/es/dashboard');
      expect(dest.searchParams.get('redirect')).toBe('//evil.com');
    });

    it('uses the locale of the address', async () => {
      const response = await proxy(requestWith(loginUrl('en', 'https://evil.com', 'signup')));

      expect(location(response).pathname).toBe('/en/dashboard');
    });
  });

  describe('one-hop cookie', () => {
    it('is set when the destination is on the same host', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/dashboard/stores')));

      const cookie = hopCookie(response);
      expect(cookie).toBeDefined();
      expect(cookie?.value).toBe('1');
      expect(cookie?.httpOnly).toBe(true);
      expect(String(cookie?.sameSite).toLowerCase()).toBe('lax');
      expect(cookie?.path).toBe('/');
      expect(cookie?.maxAge).toBe(30);
      const header = (response.headers.get('set-cookie') ?? '').toLowerCase();
      expect(header).toContain('lz-auth-redirect-hop=1');
      expect(header).toContain('max-age=30');
      expect(header).toContain('httponly');
    });

    it('is set with a full address of the same host', async () => {
      const response = await proxy(requestWith(loginUrl('es', 'http://localhost:3000/es/profile')));

      expect(hopCookie(response)?.value).toBe('1');
    });

    it('is NOT set when the destination is another store (localhost:3000 -> test.localhost:3000)', async () => {
      const response = await proxy(requestWith(loginUrl('es', 'http://test.localhost:3000/es')));

      expect(location(response).host).toBe('test.localhost:3000');
      expect(hopCookie(response)).toBeUndefined();
      expect(response.headers.get('set-cookie')).toBeNull();
    });

    it('is NOT set when it falls to /dashboard', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/login')));

      expect(location(response).pathname).toBe('/es/dashboard');
      expect(hopCookie(response)).toBeUndefined();
    });

    it('with the cookie present (1) ignores redirect, goes to /es/dashboard and clears it', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/invite/abc'), `${HOP}=1`));

      expect(location(response).pathname).toBe('/es/dashboard');
      const cookie = hopCookie(response);
      expect(cookie?.value).toBe('');
      expect(cookie?.maxAge).toBe(0);
      expect(cookie?.path).toBe('/');
      expect(cookie?.httpOnly).toBe(true);
      expect(String(cookie?.sameSite).toLowerCase()).toBe('lax');
      const header = (response.headers.get('set-cookie') ?? '').toLowerCase();
      expect(header).toContain('max-age=0');
      expect(header).toContain('path=/');
      expect(header).toContain('httponly');
      expect(header).toContain('samesite=lax');
    });

    it('with the cookie present and no redirect still goes to /dashboard and clears it', async () => {
      const response = await proxy(requestWith(loginUrl('en', undefined, 'signup'), `${HOP}=1`));

      expect(location(response).pathname).toBe('/en/dashboard');
      expect(hopCookie(response)?.maxAge).toBe(0);
    });

    it('a cookie with a value other than 1 does not cut: follows the destination', async () => {
      for (const value of ['0', 'true', '11']) {
        const response = await proxy(requestWith(loginUrl('es', '/profile'), `${HOP}=${value}`));

        expect(location(response).pathname).toBe('/es/profile');
        expect(hopCookie(response)?.value).toBe('1');
      }
    });

    it('three requests in a row: destination, cut, destination again', async () => {
      const first = await proxy(requestWith(loginUrl('es', '/invite/abc')));
      expect(location(first).pathname).toBe('/es/invite/abc');
      expect(hopCookie(first)?.value).toBe('1');

      // the browser sends back what the first response set
      const second = await proxy(requestWith(loginUrl('es', '/invite/abc'), `${HOP}=1`));
      expect(location(second).pathname).toBe('/es/dashboard');
      expect(hopCookie(second)?.maxAge).toBe(0);

      // the cookie was cleared, so the browser sends none
      const third = await proxy(requestWith(loginUrl('es', '/invite/abc')));
      expect(location(third).pathname).toBe('/es/invite/abc');
      expect(hopCookie(third)?.value).toBe('1');
    });
  });

  describe('what does not enter the branch', () => {
    it('deletion_pending=1 on a protected route still goes to /profile/danger', async () => {
      const response = await proxy(requestWith('http://localhost:3000/es/profile', 'deletion_pending=1'));

      expect(location(response).pathname).toBe('/es/profile/danger');
    });

    it('the branch runs before the gate: /es/login with deletion_pending=1 follows the destination', async () => {
      const response = await proxy(requestWith(loginUrl('es', '/dashboard'), 'deletion_pending=1'));

      expect(location(response).pathname).toBe('/es/dashboard');
    });

    it('/es/store-session/continue with a session is not redirected', async () => {
      const response = await proxy(requestWith('http://localhost:3000/es/store-session/continue?redirect=%2Fprofile'));

      expect(isRedirect(response)).toBe(false);
      expect(hopCookie(response)).toBeUndefined();
    });

    it('/auth/* is not redirected by this branch', async () => {
      const response = await proxy(requestWith('http://localhost:3000/auth/confirm?redirect=%2Fprofile'));

      expect(getRedirectLocation(response) ?? '').not.toContain('/profile');
      expect(hopCookie(response)).toBeUndefined();
    });

    it('without a session /es/login?redirect= is not redirected', async () => {
      mockIsAuthenticated = false;

      const response = await proxy(requestWith(loginUrl('es', '/dashboard')));

      expect(isRedirect(response)).toBe(false);
      expect(hopCookie(response)).toBeUndefined();
    });
  });
});
