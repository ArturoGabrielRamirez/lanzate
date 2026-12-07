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

import { describe, it, expect, beforeEach, mock } from 'bun:test';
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
