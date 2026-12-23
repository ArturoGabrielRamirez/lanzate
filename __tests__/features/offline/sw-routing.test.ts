/**
 * Service worker routing Tests
 *
 * Pure decisions of `sw-routing.ts`: how a request is classified, the cache key of a page, which saved page
 * answers a navigation, and which responses may be saved (a login redirect must never be saved as a private page).
 */

import { describe, expect, it } from 'bun:test';

import {
  classifyRequest,
  documentCacheKey,
  isAllowedDocumentPath,
  isCacheableDocumentResponse,
  isOfflinePagePath,
  offlineFallbackPath,
  pickCachedDocument,
  splitLocalePath,
  storeHomeToOperationsPath,
} from '@/features/offline/utils/sw-routing';

const ORIGIN = 'https://app.test';

function classify(url: string, extra: { method?: string; mode?: string; isRsc?: boolean } = {}) {
  return classifyRequest({ method: 'GET', mode: 'navigate', url, origin: ORIGIN, ...extra });
}

describe('classifyRequest', () => {
  it.each([
    '/es/dashboard',
    '/en/dashboard',
    '/dashboard',
    '/es/dashboard/',
    '/es/stores/tienda-1/operations',
    '/en/stores/tienda-1/operations',
    '/es/new-sale',
    '/en/new-sale',
    '/es/new-sale/',
    '/es/stores/tienda-1',
    '/en/stores/tienda-1',
    '/es/stores/tienda-1/',
  ])('navigation to %s is an allowed document', (path) => {
    expect(classify(`${ORIGIN}${path}`)).toBe('document-allowed');
  });

  it.each(['/es/stores/tienda-1/products', '/es/stores', '/es/stores/tienda-1/operations/x', '/es/profile', '/es/notifications', '/es/reply', '/es/legal/terms'])(
    'navigation to %s is a private document (network only)',
    (path) => {
      expect(classify(`${ORIGIN}${path}`)).toBe('document-private');
    },
  );

  it.each(['/es/login', '/es/s/tienda', '/en/s/tienda/product/1', '/sw.js', '/api/health', '/auth/callback', '/es/signup'])(
    'navigation to %s is ignored',
    (path) => {
      expect(classify(`${ORIGIN}${path}`)).toBe('ignore');
    },
  );

  it('a query string on an allowed page does not change the decision', () => {
    expect(classify(`${ORIGIN}/es/dashboard?x=1`)).toBe('document-allowed');
  });

  it('static files and images', () => {
    expect(classify(`${ORIGIN}/_next/static/chunks/a.js`, { mode: 'no-cors' })).toBe('static');
    expect(classify(`${ORIGIN}/_next/static/chunks/a.js?dpl=abc`, { mode: 'cors' })).toBe('static');
    expect(classify(`${ORIGIN}/_next/image?url=%2Fa.png&w=64&q=75`, { mode: 'no-cors' })).toBe('image');
    expect(classify(`${ORIGIN}/brand/logo.svg`, { mode: 'no-cors' })).toBe('image');
    expect(classify(`${ORIGIN}/pwa/icon-192.png`, { mode: 'no-cors' })).toBe('image');
  });

  it('other sub-resources are ignored (api, auth, data)', () => {
    expect(classify(`${ORIGIN}/api/orders`, { mode: 'cors' })).toBe('ignore');
    expect(classify(`${ORIGIN}/auth/callback`, { mode: 'cors' })).toBe('ignore');
    expect(classify(`${ORIGIN}/es/dashboard`, { mode: 'cors' })).toBe('ignore');
  });

  it('POST (server actions) is ignored, even to an allowed page', () => {
    expect(classify(`${ORIGIN}/es/dashboard`, { method: 'POST' })).toBe('ignore');
    expect(classify(`${ORIGIN}/_next/static/a.js`, { method: 'POST', mode: 'cors' })).toBe('ignore');
  });

  it('the method is compared case-insensitively', () => {
    expect(classify(`${ORIGIN}/es/dashboard`, { method: 'get' })).toBe('document-allowed');
  });

  it('RSC requests are ignored (header or _rsc parameter)', () => {
    expect(classify(`${ORIGIN}/es/dashboard`, { isRsc: true })).toBe('ignore');
    expect(classify(`${ORIGIN}/es/dashboard?_rsc=abc`)).toBe('ignore');
    expect(classify(`${ORIGIN}/_next/static/a.js?_rsc=abc`, { mode: 'cors' })).toBe('ignore');
  });

  it('another origin is never touched', () => {
    expect(classify('https://other.test/es/dashboard')).toBe('ignore');
    expect(classify('https://cdn.test/_next/static/a.js', { mode: 'no-cors' })).toBe('ignore');
  });

  it('an invalid URL is ignored instead of throwing', () => {
    expect(classify('not a url')).toBe('ignore');
  });
});

describe('splitLocalePath / isAllowedDocumentPath', () => {
  it('splits the locale prefix', () => {
    expect(splitLocalePath('/es/dashboard')).toEqual({ locale: 'es', path: '/dashboard' });
    expect(splitLocalePath('/en')).toEqual({ locale: 'en', path: '/' });
    expect(splitLocalePath('/dashboard')).toEqual({ locale: null, path: '/dashboard' });
    expect(splitLocalePath('/fr/dashboard')).toEqual({ locale: null, path: '/fr/dashboard' });
    expect(splitLocalePath('/es/dashboard/')).toEqual({ locale: 'es', path: '/dashboard' });
  });

  it('only the allowed pages', () => {
    expect(isAllowedDocumentPath('/es/dashboard')).toBe(true);
    expect(isAllowedDocumentPath('/es/stores/x/operations')).toBe(true);
    expect(isAllowedDocumentPath('/es/stores/x/operations/extra')).toBe(false);
    expect(isAllowedDocumentPath('/es/stores/x/products')).toBe(false);
    expect(isAllowedDocumentPath('/es/new-sale')).toBe(true);
    expect(isAllowedDocumentPath('/en/new-sale')).toBe(true);
    expect(isAllowedDocumentPath('/es/new-sale/x')).toBe(false);
    expect(isAllowedDocumentPath('/es/stores/x')).toBe(true);
    expect(isAllowedDocumentPath('/es/stores')).toBe(false);
  });
});

describe('documentCacheKey', () => {
  it('origin + path: no query, no hash, no trailing slash', () => {
    expect(documentCacheKey(`${ORIGIN}/es/dashboard/?a=1#top`)).toBe(`${ORIGIN}/es/dashboard`);
  });

  it('the locale stays in the key (two entries)', () => {
    expect(documentCacheKey(`${ORIGIN}/es/dashboard`)).not.toBe(documentCacheKey(`${ORIGIN}/en/dashboard`));
  });
});

describe('offlineFallbackPath', () => {
  it('uses the locale, and es by default', () => {
    expect(offlineFallbackPath('en')).toBe('/en/offline');
    expect(offlineFallbackPath(null)).toBe('/es/offline');
    expect(offlineFallbackPath(undefined)).toBe('/es/offline');
  });
});

describe('pickCachedDocument', () => {
  const both = ['/es/dashboard', '/en/dashboard', '/es/stores/a/operations'];

  it('the same route in the requested locale', () => {
    expect(pickCachedDocument({ requestPath: '/en/dashboard', cachedPaths: both, ownerLocale: 'es' })).toBe('/en/dashboard');
  });

  it('no prefix: the owner locale', () => {
    expect(pickCachedDocument({ requestPath: '/dashboard', cachedPaths: both, ownerLocale: 'en' })).toBe('/en/dashboard');
    expect(pickCachedDocument({ requestPath: '/dashboard', cachedPaths: both, ownerLocale: 'es' })).toBe('/es/dashboard');
  });

  it('no prefix and the owner locale is not saved: the other locale', () => {
    expect(pickCachedDocument({ requestPath: '/dashboard', cachedPaths: ['/en/dashboard'], ownerLocale: 'es' })).toBe('/en/dashboard');
  });

  it('requested locale not saved: the other locale', () => {
    expect(pickCachedDocument({ requestPath: '/en/stores/a/operations', cachedPaths: both, ownerLocale: 'en' })).toBe(
      '/es/stores/a/operations',
    );
  });

  it('nothing saved: the offline screen of the requested locale, or of the owner locale', () => {
    expect(pickCachedDocument({ requestPath: '/en/dashboard', cachedPaths: [], ownerLocale: 'es' })).toBe('/en/offline');
    expect(pickCachedDocument({ requestPath: '/dashboard', cachedPaths: [], ownerLocale: 'en' })).toBe('/en/offline');
    expect(pickCachedDocument({ requestPath: '/dashboard', cachedPaths: [], ownerLocale: null })).toBe('/es/offline');
  });

  it('another route saved does not answer this one', () => {
    expect(pickCachedDocument({ requestPath: '/es/dashboard', cachedPaths: ['/es/stores/a/operations'], ownerLocale: 'es' })).toBe(
      '/es/offline',
    );
  });

  it('ignores a trailing slash in the request and in the saved paths', () => {
    expect(pickCachedDocument({ requestPath: '/es/dashboard/', cachedPaths: ['/es/dashboard/'], ownerLocale: null })).toBe('/es/dashboard');
  });
});

describe('isCacheableDocumentResponse', () => {
  const html = { 'content-type': 'text/html; charset=utf-8' };

  function fake(overrides: { status?: number; type?: string; redirected?: boolean; headers?: Record<string, string> } = {}) {
    const headers = new Headers(overrides.headers ?? html);

    return {
      status: overrides.status ?? 200,
      type: overrides.type ?? 'basic',
      redirected: overrides.redirected ?? false,
      headers,
    };
  }

  it('a plain 200 HTML answer is saved', () => {
    expect(isCacheableDocumentResponse(fake())).toBe(true);
    expect(isCacheableDocumentResponse(fake({ headers: { 'Content-Type': 'TEXT/HTML' } }))).toBe(true);
  });

  it('a redirected answer is not (a login page under a private route)', () => {
    expect(isCacheableDocumentResponse(fake({ redirected: true }))).toBe(false);
  });

  it('opaqueredirect and status 0 are not', () => {
    expect(isCacheableDocumentResponse(fake({ type: 'opaqueredirect', status: 0 }))).toBe(false);
    expect(isCacheableDocumentResponse(fake({ type: 'opaqueredirect' }))).toBe(false);
    expect(isCacheableDocumentResponse(fake({ status: 0, type: 'opaque' }))).toBe(false);
  });

  it('other statuses are not', () => {
    for (const status of [201, 204, 301, 302, 304, 401, 403, 404, 500, 503]) {
      expect(isCacheableDocumentResponse(fake({ status }))).toBe(false);
    }
  });

  it('a 200 that is not HTML is not (JSON, no content type)', () => {
    expect(isCacheableDocumentResponse(fake({ headers: { 'content-type': 'application/json' } }))).toBe(false);
    expect(isCacheableDocumentResponse(fake({ headers: {} }))).toBe(false);
  });
});

describe('the offline screen is not a document the worker handles', () => {
  it.each(['/es/offline', '/en/offline', '/offline'])('navigation to %s is ignored (it goes to the network, so "Reintentar" works)', (path) => {
    expect(classify(`${ORIGIN}${path}`)).toBe('ignore');
  });

  it('isOfflinePagePath recognizes the screen with or without locale, and nothing else', () => {
    expect(isOfflinePagePath('/es/offline')).toBe(true);
    expect(isOfflinePagePath('/offline')).toBe(true);
    expect(isOfflinePagePath('/en/offline/')).toBe(true);
    expect(isOfflinePagePath('/es/offline/extra')).toBe(false);
    expect(isOfflinePagePath('/es/dashboard')).toBe(false);
  });

  it('it is not an allowed page to save in docs', () => {
    expect(isAllowedDocumentPath('/es/offline')).toBe(false);
  });
});

describe('storeHomeToOperationsPath', () => {
  it.each([
    ['/es/stores/shop', '/es/stores/shop/operations'],
    ['/en/stores/shop', '/en/stores/shop/operations'],
    ['/stores/shop', '/stores/shop/operations'],
    ['/es/stores/shop/', '/es/stores/shop/operations'],
  ])('the bare home %s maps to %s', (input, expected) => {
    expect(storeHomeToOperationsPath(input)).toBe(expected);
  });

  it.each([
    '/es/stores/shop/operations',
    '/es/stores/shop/products',
    '/es/stores',
    '/es/stores/',
    '/es/dashboard',
    '/es/s/shop',
    '/es/profile',
    '/',
  ])('%s is not a store home: null', (input) => {
    expect(storeHomeToOperationsPath(input)).toBeNull();
  });
});

describe('pickCachedDocument for the offline screen itself', () => {
  it('asking for the screen with nothing saved answers the screen path of that locale', () => {
    expect(pickCachedDocument({ requestPath: '/en/offline', cachedPaths: [], ownerLocale: 'es' })).toBe('/en/offline');
  });
});
