/**
 * Service worker handlers Tests
 *
 * `createServiceWorkerHandlers` runs with fake `caches`, `fetch`, clock, timers and `clients`. Covers the
 * network-first navigation (6 s timer with and without a saved copy, failing `cache.put`, `opaqueredirect`),
 * the per-client `GET_SERVE_INFO` notes, the docs generation (`CLEAR_DOCS`, `SET_OWNER`, in-flight work), the
 * requests that are not intercepted, and the install / activate lifecycle.
 */

import { beforeEach, describe, expect, it } from 'bun:test';

import { createFakeCacheStorage, type FakeCacheStorage } from '@/__tests__/helpers/fake-cache-storage';
import {
  DOCS_CACHE,
  IMAGES_CACHE,
  MAX_IMAGE_ENTRIES,
  MAX_SERVE_ENTRIES,
  META_CACHE,
  NETWORK_TIMEOUT_MS,
  OFFLINE_SCREEN_CACHE_PREFIX,
  PRIVATE_NETWORK_TIMEOUT_MS,
  SAVED_AT_HEADER,
} from '@/features/offline/constants/offline.constants';
import {
  createServiceWorkerHandlers,
  type FetchEventLike,
  type MessageEventLike,
  type ServiceWorkerDeps,
} from '@/features/offline/sw/sw-handlers';

const ORIGIN = 'https://app.test';
const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const NOW_ISO = new Date(NOW).toISOString();
const DASHBOARD = `${ORIGIN}/es/dashboard`;
const OPERATIONS = `${ORIGIN}/es/stores/tienda/operations`;
const HTML = { 'content-type': 'text/html; charset=utf-8' };
const STATIC_CACHE = 'lanzate-static-build-2';
const SCREEN_CACHE = `${OFFLINE_SCREEN_CACHE_PREFIX}build-2`;
const ES_SCREEN = `${ORIGIN}/es/offline`;
const EN_SCREEN = `${ORIGIN}/en/offline`;
const PRODUCTS = `${ORIGIN}/es/stores/tienda/products`;
const STORE_HOME = `${ORIGIN}/es/stores/tienda`;

type Handlers = ReturnType<typeof createServiceWorkerHandlers>;

interface PrecacheResult {
  saved: string[];
  skipped: Array<{ url: string; reason: string }>;
}

function htmlResponse(body = '<html>dashboard</html>', headers: Record<string, string> = HTML): Response {
  return new Response(body, { status: 200, headers });
}

function opaqueRedirect(): Response {
  const response = new Response(null, { status: 200 });

  Object.defineProperty(response, 'type', { value: 'opaqueredirect' });
  Object.defineProperty(response, 'status', { value: 0 });

  return response;
}

function redirectedResponse(): Response {
  const response = htmlResponse('<html>login</html>');

  Object.defineProperty(response, 'redirected', { value: true });

  return response;
}

function makeRequest(url: string, init: { method?: string; mode?: string; headers?: Record<string, string> } = {}): Request {
  return {
    url,
    method: init.method ?? 'GET',
    mode: init.mode ?? 'navigate',
    headers: new Headers(init.headers),
  } as unknown as Request;
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function defer<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

interface FakeEvent extends FetchEventLike {
  responded: Promise<Response> | Response | null;
  waits: Promise<unknown>[];
  settle(): Promise<void>;
  response(): Promise<Response>;
}

function makeFetchEvent(request: Request, resultingClientId?: string): FakeEvent {
  const event: FakeEvent = {
    request,
    resultingClientId,
    responded: null,
    waits: [],
    respondWith(response) {
      event.responded = response;
    },
    waitUntil(promise) {
      event.waits.push(promise);
    },
    async settle() {
      await Promise.allSettled(event.waits);
    },
    async response() {
      if (!event.responded) {
        throw new Error('respondWith was not called');
      }

      return event.responded;
    },
  };

  return event;
}

interface Harness {
  fake: FakeCacheStorage;
  warnings: unknown[][];
  fetchCalls: Array<{ input: Request | string; init?: RequestInit }>;
  fetchImpl: { current: ServiceWorkerDeps['fetch'] };
  timers: Array<{ callback: () => void; ms: number; cancelled: boolean }>;
  skipWaitingCalls: { count: number };
  claimCalls: { count: number };
  create(overrides?: Partial<ServiceWorkerDeps>): Handlers;
}

function makeHarness(fake: FakeCacheStorage = createFakeCacheStorage()): Harness {
  const warnings: unknown[][] = [];
  const fetchCalls: Harness['fetchCalls'] = [];
  const fetchImpl: Harness['fetchImpl'] = { current: async () => htmlResponse() };
  const timers: Harness['timers'] = [];
  const skipWaitingCalls = { count: 0 };
  const claimCalls = { count: 0 };

  return {
    fake,
    warnings,
    fetchCalls,
    fetchImpl,
    timers,
    skipWaitingCalls,
    claimCalls,
    create(overrides = {}) {
      return createServiceWorkerHandlers({
        caches: fake.storage,
        fetch: (input, init) => {
          fetchCalls.push({ input, init });

          return fetchImpl.current(input, init);
        },
        now: () => NOW,
        clients: {
          claim: async () => {
            claimCalls.count += 1;
          },
        },
        skipWaiting: async () => {
          skipWaitingCalls.count += 1;
        },
        buildId: 'build-2',
        precacheManifest: [],
        origin: ORIGIN,
        setTimeout: (callback, ms) => {
          const timer = { callback, ms, cancelled: false };

          timers.push(timer);

          return timer;
        },
        clearTimeout: (handle) => {
          (handle as { cancelled: boolean }).cancelled = true;
        },
        warn: (...args) => {
          warnings.push(args);
        },
        ...overrides,
      });
    },
  };
}

async function sendMessage(handlers: Handlers, data: unknown, sourceId?: string): Promise<unknown> {
  const answers: unknown[] = [];
  const waits: Promise<unknown>[] = [];
  const event: MessageEventLike = {
    data,
    ports: [{ postMessage: (message) => answers.push(message) }],
    source: sourceId ? { id: sourceId } : null,
    waitUntil: (promise) => {
      waits.push(promise);
    },
  };

  handlers.handleMessage(event);
  await Promise.all(waits);

  return answers[0];
}

async function navigate(handlers: Handlers, url: string, resultingClientId?: string) {
  const event = makeFetchEvent(makeRequest(url), resultingClientId);

  handlers.handleFetch(event);

  const response = await event.response();

  await event.settle();

  return { event, response };
}

function failNetwork(harness: Harness) {
  harness.fetchImpl.current = async () => {
    throw new TypeError('offline');
  };
}

let h: Harness;

beforeEach(() => {
  h = makeHarness();
});

describe('handleFetch: requests that are not intercepted', () => {
  it.each([
    ['POST to an allowed page', makeRequest(DASHBOARD, { method: 'POST' })],
    ['an RSC request', makeRequest(DASHBOARD, { headers: { RSC: '1' } })],
    ['an _rsc parameter', makeRequest(`${DASHBOARD}?_rsc=x`)],
    ['/api', makeRequest(`${ORIGIN}/api/orders`, { mode: 'cors' })],
    ['/auth', makeRequest(`${ORIGIN}/auth/callback`)],
    ['login', makeRequest(`${ORIGIN}/es/login`)],
    ['the public store', makeRequest(`${ORIGIN}/es/s/tienda`)],
    ['/sw.js', makeRequest(`${ORIGIN}/sw.js`, { mode: 'same-origin' })],
    ['another origin', makeRequest('https://other.test/es/dashboard')],
    ['the offline screen (it must reach the network so Retry works)', makeRequest(`${ORIGIN}/es/offline`)],
    ['the offline screen without locale', makeRequest(`${ORIGIN}/offline`)],
  ])('%s: no respondWith, nothing fetched', (_name, request) => {
    const handlers = h.create();
    const event = makeFetchEvent(request);

    handlers.handleFetch(event);

    expect(event.responded).toBeNull();
    expect(h.fetchCalls).toHaveLength(0);
  });
});

describe('handleFetch: allowed page, network first', () => {
  it('the network answer is returned and saved with the saved-at header and the key without query', async () => {
    h.fetchImpl.current = async () => htmlResponse('<html>fresh</html>');

    const { response } = await navigate(h.create(), `${DASHBOARD}?x=1`);

    expect(await response.text()).toBe('<html>fresh</html>');
    expect(h.fake.urls(DOCS_CACHE)).toEqual([DASHBOARD]);
    expect(await h.fake.textOf(DOCS_CACHE, DASHBOARD)).toBe('<html>fresh</html>');
    expect(h.fake.headersOf(DOCS_CACHE, DASHBOARD)?.get(SAVED_AT_HEADER)).toBe(NOW_ISO);
  });

  it('fetches the event request itself (navigations use redirect: manual)', async () => {
    const request = makeRequest(DASHBOARD);
    const event = makeFetchEvent(request);

    h.create().handleFetch(event);
    await event.response();

    expect(h.fetchCalls[0].input).toBe(request);
  });

  it('the saved copy drops content-encoding and content-length (the body is already decoded)', async () => {
    h.fetchImpl.current = async () =>
      htmlResponse('<html>x</html>', { ...HTML, 'content-encoding': 'br', 'content-length': '999' });

    await navigate(h.create(), DASHBOARD);

    const headers = h.fake.headersOf(DOCS_CACHE, DASHBOARD);

    expect(headers?.get('content-encoding')).toBeNull();
    expect(headers?.get('content-length')).toBeNull();
    expect(headers?.get('content-type')).toContain('text/html');
  });

  it('network down with a saved copy: serves the copy', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', HTML);
    failNetwork(h);

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(await response.text()).toBe('<html>old</html>');
  });

  it('reads the saved copy with ignoreVary (the page was saved with a Vary header)', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', { ...HTML, vary: 'RSC, Next-Router-State-Tree' });
    failNetwork(h);

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(await response.text()).toBe('<html>old</html>');
    expect(h.fake.matchCalls.some((call) => call.cacheName === DOCS_CACHE && call.options?.ignoreVary === true)).toBe(true);
  });

  it('network down and nothing saved: a network error (the browser page, as without a worker)', async () => {
    failNetwork(h);

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(response.type).toBe('error');
  });

  it('a request without locale (start_url) is answered with the owner locale copy', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'en' });
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/es/dashboard`, 'ES', HTML);
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/en/dashboard`, 'EN', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, `${ORIGIN}/dashboard`);

    expect(await response.text()).toBe('EN');
  });

  it('the operations page is saved under its own key', async () => {
    await navigate(h.create(), OPERATIONS);

    expect(h.fake.urls(DOCS_CACHE)).toEqual([OPERATIONS]);
  });

  it('a non-HTML or error answer is returned but not saved', async () => {
    h.fetchImpl.current = async () => new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    await navigate(h.create(), DASHBOARD);
    h.fetchImpl.current = async () => new Response('boom', { status: 500, headers: HTML });

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(response.status).toBe(500);
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('a redirected answer (login under a private route) is returned but not saved', async () => {
    h.fetchImpl.current = async () => redirectedResponse();

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(await response.text()).toBe('<html>login</html>');
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('an opaqueredirect is delivered as it is and is not saved', async () => {
    const redirect = opaqueRedirect();

    h.fetchImpl.current = async () => redirect;

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(response).toBe(redirect);
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('an opaqueredirect does not overwrite an older saved copy', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', HTML);
    h.fetchImpl.current = async () => opaqueRedirect();

    await navigate(h.create(), DASHBOARD);

    expect(await h.fake.textOf(DOCS_CACHE, DASHBOARD)).toBe('<html>old</html>');
  });
});

describe('handleFetch: cache.put fails', () => {
  it('the page answer still reaches the user and the failure is a warning', async () => {
    h.fake.failPut(DOCS_CACHE);
    h.fetchImpl.current = async () => htmlResponse('<html>fresh</html>');

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(await response.text()).toBe('<html>fresh</html>');
    expect(h.warnings.some((entry) => String(entry[0]).includes('could not save the page'))).toBe(true);
  });

  it('a static file still arrives when saving it fails', async () => {
    h.fake.failPut(STATIC_CACHE);
    h.fetchImpl.current = async () => new Response('console.log(1)', { status: 200 });

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/_next/static/chunks/a.js`, { mode: 'no-cors' }));

    h.create().handleFetch(event);

    const response = await event.response();

    await event.settle();

    expect(await response.text()).toBe('console.log(1)');
    expect(h.warnings.some((entry) => String(entry[0]).includes('could not save the static file'))).toBe(true);
  });

  it('an image still arrives when saving it fails', async () => {
    h.fake.failPut(IMAGES_CACHE);
    h.fetchImpl.current = async () => new Response('png', { status: 200 });

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/brand/logo.png`, { mode: 'no-cors' }));

    h.create().handleFetch(event);

    expect(await (await event.response()).text()).toBe('png');
    await event.settle();
    expect(h.warnings.some((entry) => String(entry[0]).includes('could not save the image'))).toBe(true);
  });

  it('serving a saved copy whose read fails ends in a network error, not a throw', async () => {
    failNetwork(h);

    const broken = {
      open: async () => {
        throw new Error('disk');
      },
    } as unknown as CacheStorage;
    const { response } = await navigate(h.create({ caches: broken }), DASHBOARD);

    expect(response.type).toBe('error');
  });
});

describe('handleFetch: the 6 second timer', () => {
  it('the timer is NETWORK_TIMEOUT_MS (6 s) and is cancelled when the network answers first', async () => {
    await navigate(h.create(), DASHBOARD);

    expect(NETWORK_TIMEOUT_MS).toBe(6000);
    expect(h.timers).toHaveLength(1);
    expect(h.timers[0].ms).toBe(6000);
    expect(h.timers[0].cancelled).toBe(true);
  });

  it('timer fires with a saved copy: serves the copy, and the late answer refreshes it', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', HTML);

    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const event = makeFetchEvent(makeRequest(DASHBOARD));

    h.create().handleFetch(event);
    await flush();
    h.timers[0].callback();

    const response = await event.response();

    expect(await response.text()).toBe('<html>old</html>');

    network.resolve(htmlResponse('<html>late</html>'));
    await event.settle();

    expect(await h.fake.textOf(DOCS_CACHE, DASHBOARD)).toBe('<html>late</html>');
  });

  it('timer fires with a saved copy and the slow request then fails: the copy stays and nothing breaks', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', HTML);

    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const event = makeFetchEvent(makeRequest(DASHBOARD));

    h.create().handleFetch(event);
    await flush();
    h.timers[0].callback();

    expect(await (await event.response()).text()).toBe('<html>old</html>');

    network.reject(new TypeError('offline'));
    await event.settle();

    expect(await h.fake.textOf(DOCS_CACHE, DASHBOARD)).toBe('<html>old</html>');
  });

  it('timer fires with NO saved copy: waits for the slow answer instead of an error', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const event = makeFetchEvent(makeRequest(DASHBOARD));

    h.create().handleFetch(event);
    await flush();
    h.timers[0].callback();
    network.resolve(htmlResponse('<html>slow</html>'));

    const response = await event.response();

    expect(await response.text()).toBe('<html>slow</html>');
  });

  it('timer fires with no saved copy and the request then fails: the navigation fails', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const event = makeFetchEvent(makeRequest(DASHBOARD));

    h.create().handleFetch(event);
    await flush();
    h.timers[0].callback();
    network.reject(new TypeError('offline'));

    let failed = false;

    try {
      await event.response();
    } catch {
      failed = true;
    }

    expect(failed).toBe(true);
  });

  it('the network wins before the timer: the saved copy is not used', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', HTML);
    h.fetchImpl.current = async () => htmlResponse('<html>fresh</html>');

    const handlers = h.create();
    const { response } = await navigate(handlers, DASHBOARD, 'client-1');

    expect(await response.text()).toBe('<html>fresh</html>');
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({ fromCache: false, savedAt: null });
  });
});

describe('handleFetch: private pages, static files and images', () => {
  it('a private page goes to the network and is never saved', async () => {
    h.fetchImpl.current = async () => htmlResponse('<html>products</html>');

    const { response } = await navigate(h.create(), `${ORIGIN}/es/stores/tienda/products`);

    expect(await response.text()).toBe('<html>products</html>');
    expect(h.fake.names()).toEqual([]);
  });

  it('a private page without network: a network error and a warning', async () => {
    failNetwork(h);

    const { response } = await navigate(h.create(), `${ORIGIN}/es/profile`);

    expect(response.type).toBe('error');
    expect(h.warnings).toHaveLength(1);
  });

  it('a static file is answered from the cache ignoring the query (?dpl=)', async () => {
    await h.fake.seed(STATIC_CACHE, `${ORIGIN}/_next/static/chunks/a.js`, 'cached-js');

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/_next/static/chunks/a.js?dpl=zzz`, { mode: 'no-cors' }));

    h.create().handleFetch(event);

    expect(await (await event.response()).text()).toBe('cached-js');
    expect(h.fetchCalls).toHaveLength(0);
  });

  it('a static file of the previous build is still found', async () => {
    await h.fake.seed('lanzate-static-build-1', `${ORIGIN}/_next/static/chunks/old.js`, 'old-js');

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/_next/static/chunks/old.js`, { mode: 'no-cors' }));

    h.create().handleFetch(event);

    expect(await (await event.response()).text()).toBe('old-js');
  });

  it('a missing static file is fetched and saved without the query', async () => {
    h.fetchImpl.current = async () => new Response('new-js', { status: 200 });

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/_next/static/chunks/n.js?dpl=1`, { mode: 'no-cors' }));

    h.create().handleFetch(event);

    expect(await (await event.response()).text()).toBe('new-js');
    await event.settle();
    expect(h.fake.urls(STATIC_CACHE)).toEqual([`${ORIGIN}/_next/static/chunks/n.js`]);
  });

  it('a 404 static file is not saved', async () => {
    h.fetchImpl.current = async () => new Response('nope', { status: 404 });

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/_next/static/chunks/missing.js`, { mode: 'no-cors' }));

    h.create().handleFetch(event);
    await event.response();
    await event.settle();

    expect(h.fake.urls(STATIC_CACHE)).toEqual([]);
  });

  it('an image is answered from the cache and refreshed in the background', async () => {
    await h.fake.seed(IMAGES_CACHE, `${ORIGIN}/brand/logo.png`, 'old-png');
    h.fetchImpl.current = async () => new Response('new-png', { status: 200 });

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/brand/logo.png`, { mode: 'no-cors' }));

    h.create().handleFetch(event);

    expect(await (await event.response()).text()).toBe('old-png');
    await event.settle();
    expect(await h.fake.textOf(IMAGES_CACHE, `${ORIGIN}/brand/logo.png`)).toBe('new-png');
  });

  it('the image cache is trimmed to MAX_IMAGE_ENTRIES, oldest first', async () => {
    for (let i = 0; i < MAX_IMAGE_ENTRIES; i += 1) {
      await h.fake.seed(IMAGES_CACHE, `${ORIGIN}/brand/i${i}.png`, 'x');
    }

    h.fetchImpl.current = async () => new Response('x', { status: 200 });

    const event = makeFetchEvent(makeRequest(`${ORIGIN}/brand/extra.png`, { mode: 'no-cors' }));

    h.create().handleFetch(event);
    await event.response();
    await event.settle();

    const urls = h.fake.urls(IMAGES_CACHE);

    expect(urls).toHaveLength(MAX_IMAGE_ENTRIES);
    expect(urls).not.toContain(`${ORIGIN}/brand/i0.png`);
    expect(urls).toContain(`${ORIGIN}/brand/extra.png`);
  });
});

describe('GET_SERVE_INFO', () => {
  async function serveFromCopy(handlers: Handlers, clientId: string | undefined = 'client-1', url = DASHBOARD) {
    failNetwork(h);

    return navigate(handlers, url, clientId);
  }

  it('fromCache true with the saved-at of the copy, only when the copy was served', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', { ...HTML, [SAVED_AT_HEADER]: '2026-12-01T10:00:00.000Z' });

    const handlers = h.create();

    await serveFromCopy(handlers);

    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({
      fromCache: true,
      savedAt: '2026-12-01T10:00:00.000Z',
    });
  });

  it('another client, or a message without a source, gets fromCache false', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);

    const handlers = h.create();

    await serveFromCopy(handlers);

    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-2')).toEqual({ fromCache: false, savedAt: null });
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' })).toEqual({ fromCache: false, savedAt: null });
  });

  it('the note is already written when the navigation is delivered (no race with the page)', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);
    failNetwork(h);

    const event = makeFetchEvent(makeRequest(DASHBOARD), 'client-1');

    h.create().handleFetch(event);
    await event.response();

    // No settle(): right when the response is available the note must be there.
    expect(h.fake.urls(META_CACHE)).toContain(`${ORIGIN}/meta/serve/client-1`);
    expect(event.waits.length).toBeGreaterThan(0);
  });

  it('survives a worker restart (new handlers on the same caches)', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);
    await serveFromCopy(h.create());

    const restarted = makeHarness(h.fake).create();

    expect(await sendMessage(restarted, { type: 'GET_SERVE_INFO' }, 'client-1')).toMatchObject({ fromCache: true });
  });

  it('two concurrent navigations leave two entries (nothing lost)', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'y', HTML);
    failNetwork(h);

    const handlers = h.create();
    const a = makeFetchEvent(makeRequest(DASHBOARD), 'client-a');
    const b = makeFetchEvent(makeRequest(OPERATIONS), 'client-b');

    handlers.handleFetch(a);
    handlers.handleFetch(b);
    await Promise.all([a.response(), b.response()]);
    await Promise.all([a.settle(), b.settle()]);

    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-a')).toMatchObject({ fromCache: true });
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-b')).toMatchObject({ fromCache: true });
  });

  it('past MAX_SERVE_ENTRIES the oldest are pruned and the newest stays', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);

    const handlers = h.create();

    for (let i = 0; i < MAX_SERVE_ENTRIES + 3; i += 1) {
      await serveFromCopy(handlers, `client-${i}`);
    }

    const serveUrls = h.fake.urls(META_CACHE).filter((url) => url.includes('/meta/serve/'));

    expect(serveUrls).toHaveLength(MAX_SERVE_ENTRIES);
    expect(serveUrls).toContain(`${ORIGIN}/meta/serve/client-${MAX_SERVE_ENTRIES + 2}`);
    expect(serveUrls).not.toContain(`${ORIGIN}/meta/serve/client-0`);
  });

  it('a navigation without resultingClientId writes no note', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);

    failNetwork(h);
    await navigate(h.create(), DASHBOARD);

    expect(h.fake.urls(META_CACHE)).toEqual([]);
  });

  it('a failing note write does not break the navigation', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'saved', HTML);
    h.fake.failPut(META_CACHE);

    const { response } = await serveFromCopy(h.create());

    expect(await response.text()).toBe('saved');
    expect(h.warnings.some((entry) => String(entry[0]).includes('could not note the served copy'))).toBe(true);
  });

  it('no meta cache at all: fromCache false', async () => {
    expect(await sendMessage(h.create(), { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({ fromCache: false, savedAt: null });
  });
});

describe('SET_OWNER and CLEAR_DOCS', () => {
  it('first owner: changed, saved; the same owner again: not changed and docs kept', async () => {
    const handlers = h.create();

    expect(await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' })).toEqual({ changed: true });

    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);

    expect(await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' })).toEqual({ changed: false });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([DASHBOARD]);
    expect(handlers.getGeneration()).toBe(1);
  });

  it('another owner empties docs and bumps the generation', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);

    const before = handlers.getGeneration();

    expect(await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u2', locale: 'es' })).toEqual({ changed: true });
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
    expect(handlers.getGeneration()).toBe(before + 1);
  });

  it('same owner, new locale: keeps docs, no generation change, updates the locale', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/es/dashboard`, 'ES', HTML);
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/en/dashboard`, 'EN', HTML);

    const before = handlers.getGeneration();

    expect(await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'en' })).toEqual({ changed: false });
    expect(handlers.getGeneration()).toBe(before);
    expect(JSON.parse((await h.fake.textOf(META_CACHE, `${ORIGIN}/meta/owner`)) ?? '{}')).toEqual({ ownerId: 'u1', locale: 'en' });
  });

  it('an invalid locale falls back to es', async () => {
    await sendMessage(h.create(), { type: 'SET_OWNER', ownerId: 'u1', locale: 'fr' });

    expect(JSON.parse((await h.fake.textOf(META_CACHE, `${ORIGIN}/meta/owner`)) ?? '{}')).toEqual({ ownerId: 'u1', locale: 'es' });
  });

  it('CLEAR_DOCS deletes docs, the owner and every meta/serve entry, and bumps the generation', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);
    await h.fake.seed(META_CACHE, `${ORIGIN}/meta/serve/c1`, '{}');
    await h.fake.seed(META_CACHE, `${ORIGIN}/meta/serve/c2`, '{}');

    const before = handlers.getGeneration();

    expect(await sendMessage(handlers, { type: 'CLEAR_DOCS' })).toEqual({});
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
    expect(h.fake.names()).not.toContain(META_CACHE);
    expect(handlers.getGeneration()).toBe(before + 1);
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'c1')).toEqual({ fromCache: false, savedAt: null });
  });

  it('CLEAR_DOCS with nothing saved does not fail', async () => {
    expect(await sendMessage(h.create(), { type: 'CLEAR_DOCS' })).toEqual({});
  });

  it('CLEAR_DOCS keeps the static files', async () => {
    await h.fake.seed(STATIC_CACHE, `${ORIGIN}/_next/static/a.js`, 'js');
    await sendMessage(h.create(), { type: 'CLEAR_DOCS' });

    expect(h.fake.names()).toContain(STATIC_CACHE);
  });
});

describe('generation: work in flight when the docs are cleared', () => {
  it('PRECACHE_DOCS in flight and CLEAR_DOCS: what comes back is not saved', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const precache = sendMessage(handlers, { type: 'PRECACHE_DOCS', urls: [DASHBOARD, OPERATIONS] });

    await flush();
    await sendMessage(handlers, { type: 'CLEAR_DOCS' });
    network.resolve(htmlResponse());

    const result = (await precache) as PrecacheResult;

    expect(result.saved).toEqual([]);
    expect(result.skipped.map((item) => item.reason)).toEqual(['cleared', 'cleared']);
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('PRECACHE_DOCS in flight and SET_OWNER with another owner: the old user pages are not saved', async () => {
    const network = defer<Response>();
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    h.fetchImpl.current = () => network.promise;

    const precache = sendMessage(handlers, { type: 'PRECACHE_DOCS', urls: [DASHBOARD] });

    await flush();
    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u2', locale: 'es' });
    network.resolve(htmlResponse('<html>user 1</html>'));
    await precache;

    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('a navigation in flight and CLEAR_DOCS: the user gets the page but it is not saved', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const event = makeFetchEvent(makeRequest(DASHBOARD));

    handlers.handleFetch(event);
    await flush();
    await sendMessage(handlers, { type: 'CLEAR_DOCS' });
    network.resolve(htmlResponse('<html>old user</html>'));

    expect(await (await event.response()).text()).toBe('<html>old user</html>');
    await event.settle();
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('a late answer after the timer and CLEAR_DOCS is not saved either', async () => {
    await h.fake.seed(DOCS_CACHE, DASHBOARD, '<html>old</html>', HTML);

    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const event = makeFetchEvent(makeRequest(DASHBOARD));

    handlers.handleFetch(event);
    await flush();
    h.timers[0].callback();
    await event.response();
    await sendMessage(handlers, { type: 'CLEAR_DOCS' });
    network.resolve(htmlResponse('<html>late</html>'));
    await event.settle();

    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('CLEAR_DOCS between the body read and the put: nothing is saved', async () => {
    const handlers = h.create();

    h.fetchImpl.current = async () => {
      const response = htmlResponse('<html>slow body</html>');

      response.clone = () => {
        const copy = htmlResponse('<html>slow body</html>');
        const read = copy.arrayBuffer.bind(copy);

        // The clear lands while `storeDocument` waits for the body.
        copy.arrayBuffer = async () => {
          const buffer = await read();

          await sendMessage(handlers, { type: 'CLEAR_DOCS' });

          return buffer;
        };

        return copy;
      };

      return response;
    };

    const { response } = await navigate(handlers, DASHBOARD);

    expect(await response.text()).toBe('<html>slow body</html>');
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });
});

describe('PRECACHE_DOCS', () => {
  it('saves allowed pages with redirect: manual and the same-origin credentials', async () => {
    const result = await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [DASHBOARD, OPERATIONS] });

    expect(result).toEqual({ saved: [DASHBOARD, OPERATIONS], skipped: [] });
    expect(h.fetchCalls[0].init).toMatchObject({ redirect: 'manual', credentials: 'same-origin' });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([DASHBOARD, OPERATIONS]);
    expect(h.fake.headersOf(DOCS_CACHE, DASHBOARD)?.get(SAVED_AT_HEADER)).toBe(NOW_ISO);
  });

  it('a redirected URL (opaqueredirect) is not saved and is reported', async () => {
    h.fetchImpl.current = async () => opaqueRedirect();

    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [DASHBOARD] })) as PrecacheResult;

    expect(result.saved).toEqual([]);
    expect(result.skipped).toEqual([{ url: DASHBOARD, reason: 'redirect' }]);
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('a 404 is skipped with its status; a network failure is skipped and the next one is still tried', async () => {
    let call = 0;

    h.fetchImpl.current = async () => {
      call += 1;

      if (call === 1) {
        return new Response('nope', { status: 404, headers: HTML });
      }

      if (call === 2) {
        throw new TypeError('offline');
      }

      return htmlResponse();
    };

    const result = (await sendMessage(h.create(), {
      type: 'PRECACHE_DOCS',
      urls: [DASHBOARD, OPERATIONS, `${ORIGIN}/en/dashboard`],
    })) as PrecacheResult;

    expect(result.saved).toEqual([`${ORIGIN}/en/dashboard`]);
    expect(result.skipped).toEqual([
      { url: DASHBOARD, reason: 'status-404' },
      { url: OPERATIONS, reason: 'fetch-failed' },
    ]);
  });

  it('not allowed pages, other origins and invalid URLs are skipped without fetching', async () => {
    const result = (await sendMessage(h.create(), {
      type: 'PRECACHE_DOCS',
      urls: [`${ORIGIN}/es/stores/tienda/products`, 'https://other.test/es/dashboard', 'http://[bad'],
    })) as PrecacheResult;

    expect(result.saved).toEqual([]);
    expect(result.skipped.map((item) => item.reason)).toEqual(['not-allowed', 'not-allowed', 'invalid-url']);
    expect(h.fetchCalls).toHaveLength(0);
  });

  it('a relative URL is resolved against the origin; the query is dropped from the key', async () => {
    const result = await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: ['/es/dashboard?x=1'] });

    expect(result).toEqual({ saved: ['/es/dashboard?x=1'], skipped: [] });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([DASHBOARD]);
  });

  it('a failing put is reported as fetch-failed and does not throw', async () => {
    h.fake.failPut(DOCS_CACHE);

    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [DASHBOARD] })) as PrecacheResult;

    expect(result.saved).toEqual([]);
    expect(result.skipped).toEqual([{ url: DASHBOARD, reason: 'fetch-failed' }]);
  });

  it('the offline screen URL is accepted and saved in its own per-build cache, not in docs', async () => {
    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [`${ORIGIN}/es/offline`] })) as PrecacheResult;

    expect(result.saved).toEqual([`${ORIGIN}/es/offline`]);
    expect(h.fake.urls(SCREEN_CACHE)).toEqual([`${ORIGIN}/es/offline`]);
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('urls that are not an array are treated as empty', async () => {
    expect(await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: 'nope' })).toEqual({ saved: [], skipped: [] });
  });
});

describe('GET_STATUS', () => {
  it('counts the static files of this build and lists the saved pages with their date', async () => {
    await h.fake.seed(STATIC_CACHE, `${ORIGIN}/_next/static/a.js`, 'a');
    await h.fake.seed(STATIC_CACHE, `${ORIGIN}/_next/static/b.js`, 'b');
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', { ...HTML, [SAVED_AT_HEADER]: NOW_ISO, vary: 'RSC' });

    const handlers = h.create({ precacheManifest: ['/_next/static/a.js', '/_next/static/b.js', '/_next/static/c.js'] });

    expect(await sendMessage(handlers, { type: 'GET_STATUS' })).toEqual({
      buildId: 'build-2',
      staticCached: 2,
      staticTotal: 3,
      docs: [{ url: '/es/dashboard', savedAt: NOW_ISO }],
    });
  });

  it('empty state', async () => {
    expect(await sendMessage(h.create(), { type: 'GET_STATUS' })).toEqual({
      buildId: 'build-2',
      staticCached: 0,
      staticTotal: 0,
      docs: [],
    });
  });
});

describe('handleMessage', () => {
  it('ignores data that is not a message, and unknown types get an undefined answer', async () => {
    const handlers = h.create();
    const event: MessageEventLike = { data: 'hello', ports: [{ postMessage: () => {} }], source: null, waitUntil: () => {} };

    handlers.handleMessage(event);
    expect(await sendMessage(handlers, { type: 'WHATEVER' })).toBeUndefined();
  });

  it('an error while answering is reported as { error: true } on the port and as a warning', async () => {
    const broken = {
      open: async () => {
        throw new Error('disk');
      },
    } as unknown as CacheStorage;
    const handlers = h.create({ caches: broken });

    expect(await sendMessage(handlers, { type: 'PRECACHE_DOCS', urls: [] })).toEqual({ saved: [], skipped: [] });
    expect(await sendMessage(handlers, { type: 'GET_STATUS' })).toEqual({ error: true });
    expect(h.warnings.length).toBeGreaterThan(0);
  });

  it('a message without port does not throw', async () => {
    const handlers = h.create();
    const waits: Promise<unknown>[] = [];

    handlers.handleMessage({ data: { type: 'CLEAR_DOCS' }, ports: [], source: null, waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
  });
});

describe('install and activate', () => {
  const manifest = ['/_next/static/a.js', '/_next/static/b.js', '/_next/static/c.js'];

  async function install(handlers: Handlers) {
    const waits: Promise<unknown>[] = [];

    handlers.handleInstall({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
  }

  async function activate(handlers: Handlers) {
    const waits: Promise<unknown>[] = [];

    handlers.handleActivate({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
  }

  it('saves the manifest files in the cache of this build and skips waiting', async () => {
    h.fetchImpl.current = async (input) => new Response(`file ${String(input)}`, { status: 200 });

    await install(h.create({ precacheManifest: manifest }));

    expect(h.fake.urls(STATIC_CACHE).sort()).toEqual(manifest.map((path) => `${ORIGIN}${path}`));
    expect(h.skipWaitingCalls.count).toBe(1);
  });

  it('a file that fails (network error or 404) does not cancel the install', async () => {
    h.fetchImpl.current = async (input) => {
      if (String(input).endsWith('a.js')) {
        throw new TypeError('offline');
      }

      if (String(input).endsWith('b.js')) {
        return new Response('missing', { status: 404 });
      }

      return new Response('ok', { status: 200 });
    };

    await install(h.create({ precacheManifest: manifest }));

    expect(h.fake.urls(STATIC_CACHE)).toEqual([`${ORIGIN}/_next/static/c.js`]);
    expect(h.skipWaitingCalls.count).toBe(1);
    expect(h.warnings.some((entry) => String(entry[0]).includes('2 static files could not be saved'))).toBe(true);
  });

  it('a cache.put that fails in the precache does not cancel the install', async () => {
    h.fake.failPut(STATIC_CACHE);

    await install(h.create({ precacheManifest: manifest }));

    expect(h.skipWaitingCalls.count).toBe(1);
  });

  it('files of the previous build are copied without going to the network', async () => {
    await h.fake.seed('lanzate-static-build-1', `${ORIGIN}/_next/static/a.js`, 'from-old-build');
    h.fetchImpl.current = async () => new Response('from-network', { status: 200 });

    await install(h.create({ precacheManifest: manifest }));

    expect(await h.fake.textOf(STATIC_CACHE, `${ORIGIN}/_next/static/a.js`)).toBe('from-old-build');
    // Install also fetches the two "no connection" screens (not static files): only the static ones are checked.
    const staticFetches = h.fetchCalls.map((call) => String(call.input)).filter((url) => url.includes('/_next/static/'))

    expect(staticFetches.sort()).toEqual([
      `${ORIGIN}/_next/static/b.js`,
      `${ORIGIN}/_next/static/c.js`,
    ]);
  });

  it('an install with an empty manifest still finishes', async () => {
    await install(h.create());

    expect(h.skipWaitingCalls.count).toBe(1);
  });

  it('activate keeps the current build and the previous one, deletes older ones, and claims the clients', async () => {
    await h.fake.seed('lanzate-static-build-0', `${ORIGIN}/a`, 'x');
    await h.fake.seed('lanzate-static-build-1', `${ORIGIN}/a`, 'x');
    await h.fake.seed(STATIC_CACHE, `${ORIGIN}/a`, 'x');
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);
    await h.fake.seed('unrelated-cache', `${ORIGIN}/a`, 'x');

    await activate(h.create());

    expect(h.fake.names().sort()).toEqual([DOCS_CACHE, 'lanzate-static-build-1', STATIC_CACHE, 'unrelated-cache'].sort());
    expect(h.claimCalls.count).toBe(1);
  });

  it('activate claims even when listing the caches fails', async () => {
    const broken = {
      keys: async () => {
        throw new Error('disk');
      },
    } as unknown as CacheStorage;

    await activate(h.create({ caches: broken }));

    expect(h.claimCalls.count).toBe(1);
    expect(h.warnings.length).toBeGreaterThan(0);
  });
});

describe('the offline screen cache (lanzate-offline-<BUILD_ID>)', () => {
  async function install(handlers: Handlers) {
    const waits: Promise<unknown>[] = [];

    handlers.handleInstall({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
  }

  async function activate(handlers: Handlers) {
    const waits: Promise<unknown>[] = [];

    handlers.handleActivate({ waitUntil: (p) => void waits.push(p) });
    await Promise.all(waits);
  }

  const screenFetches = () => h.fetchCalls.filter((call) => String(call.input).endsWith('/offline'));

  it('install saves both screens with redirect: manual, in the cache of this build', async () => {
    h.fetchImpl.current = async (input) => htmlResponse(`screen ${String(input)}`);

    await install(h.create());

    expect(h.fake.urls(SCREEN_CACHE).sort()).toEqual([EN_SCREEN, ES_SCREEN]);
    expect(await h.fake.textOf(SCREEN_CACHE, ES_SCREEN)).toBe(`screen ${ES_SCREEN}`);
    expect(screenFetches()).toHaveLength(2);
    expect(screenFetches().every((call) => (call.init as RequestInit | undefined)?.redirect === 'manual')).toBe(true);
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('install does not save a redirect (opaqueredirect), a 404 or a non-HTML answer', async () => {
    h.fetchImpl.current = async (input) => {
      if (String(input) === ES_SCREEN) {
        return opaqueRedirect();
      }

      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    };

    await install(h.create());

    expect(h.fake.names()).not.toContain(SCREEN_CACHE);

    h.fetchImpl.current = async () => new Response('nope', { status: 404, headers: HTML });
    await install(h.create());

    expect(h.fake.names()).not.toContain(SCREEN_CACHE);
  });

  it('install does not save a redirected answer (a login page under the screen URL)', async () => {
    h.fetchImpl.current = async () => redirectedResponse();

    await install(h.create());

    expect(h.fake.names()).not.toContain(SCREEN_CACHE);
  });

  it('a network failure while fetching the screens does not cancel the install', async () => {
    failNetwork(h);

    await install(h.create({ precacheManifest: ['/_next/static/a.js'] }));

    expect(h.skipWaitingCalls.count).toBe(1);
    expect(h.fake.names()).not.toContain(SCREEN_CACHE);
    expect(h.warnings.some((entry) => String(entry[0]).includes('could not save the offline screen'))).toBe(true);
  });

  it('CLEAR_DOCS and an owner change leave the screens alone', async () => {
    const handlers = h.create();

    await install(handlers);
    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u2', locale: 'es' });

    expect(h.fake.urls(SCREEN_CACHE).sort()).toEqual([EN_SCREEN, ES_SCREEN]);

    await sendMessage(handlers, { type: 'CLEAR_DOCS' });

    expect(h.fake.urls(SCREEN_CACHE).sort()).toEqual([EN_SCREEN, ES_SCREEN]);
  });

  it('activate deletes the screens of other builds and keeps the current one and unrelated caches', async () => {
    await h.fake.seed(`${OFFLINE_SCREEN_CACHE_PREFIX}build-1`, ES_SCREEN, 'old');
    await h.fake.seed(`${OFFLINE_SCREEN_CACHE_PREFIX}build-0`, ES_SCREEN, 'older');
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'current', HTML);
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'x', HTML);
    await h.fake.seed('unrelated-cache', `${ORIGIN}/a`, 'x');

    await activate(h.create());

    expect(h.fake.names().sort()).toEqual([DOCS_CACHE, SCREEN_CACHE, 'unrelated-cache'].sort());
  });

  it('PRECACHE_DOCS does not fetch or rewrite a screen that is already saved', async () => {
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'saved at install', HTML);

    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [ES_SCREEN] })) as PrecacheResult;

    expect(result.saved).toEqual([ES_SCREEN]);
    expect(screenFetches()).toHaveLength(0);
    expect(await h.fake.textOf(SCREEN_CACHE, ES_SCREEN)).toBe('saved at install');
  });

  it('PRECACHE_DOCS saves a missing screen even with no owner recorded', async () => {
    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [ES_SCREEN] })) as PrecacheResult;

    expect(result.saved).toEqual([ES_SCREEN]);
    expect(await h.fake.textOf(SCREEN_CACHE, ES_SCREEN)).toBe('<html>dashboard</html>');
  });

  it('PRECACHE_DOCS of a redirected screen URL is reported and not saved', async () => {
    h.fetchImpl.current = async () => opaqueRedirect();

    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [ES_SCREEN] })) as PrecacheResult;

    expect(result.skipped).toEqual([{ url: ES_SCREEN, reason: 'redirect' }]);
    expect(h.fake.names()).not.toContain(SCREEN_CACHE);
  });

  it('never writes the meta cache (no owner, no serve entries) when it serves or saves a screen', async () => {
    const handlers = h.create();

    await install(handlers);
    failNetwork(h);
    await navigate(handlers, PRODUCTS, 'client-1');
    await navigate(handlers, DASHBOARD, 'client-2');

    // Reading opens the caches (an empty one is created); what matters is that nothing was written in them.
    expect(h.fake.urls(META_CACHE)).toEqual([]);
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({ fromCache: false, savedAt: null });
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-2')).toEqual({ fromCache: false, savedAt: null });
  });
});

describe('the offline screen instead of the browser error', () => {
  async function seedScreens(...locales: Array<'es' | 'en'>) {
    for (const locale of locales) {
      await h.fake.seed(SCREEN_CACHE, `${ORIGIN}/${locale}/offline`, `screen-${locale}`, HTML);
    }
  }

  it('an allowed page with no saved copy and no network: the screen (status 200, not an error)', async () => {
    await seedScreens('es', 'en');
    failNetwork(h);

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(response.type).not.toBe('error');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('screen-es');
  });

  it('an allowed page WITH a saved copy still gets the copy, not the screen', async () => {
    await seedScreens('es');
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'copy', HTML);
    failNetwork(h);

    const { response } = await navigate(h.create(), DASHBOARD);

    expect(await response.text()).toBe('copy');
  });

  it('a private page without network: the screen, and a warning', async () => {
    await seedScreens('es');
    failNetwork(h);

    const { response } = await navigate(h.create(), `${ORIGIN}/es/profile`);

    expect(await response.text()).toBe('screen-es');
    expect(h.warnings).toHaveLength(1);
  });

  it('the screen has the language of the requested route', async () => {
    await seedScreens('es', 'en');
    failNetwork(h);

    const { response } = await navigate(h.create(), `${ORIGIN}/en/stores/tienda/products`);

    expect(await response.text()).toBe('screen-en');
  });

  it('only the other language is saved: it is better than the browser error', async () => {
    await seedScreens('en');
    failNetwork(h);

    const { response } = await navigate(h.create(), PRODUCTS);

    expect(await response.text()).toBe('screen-en');
  });

  it('a route without locale uses the owner locale', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'en' });
    await seedScreens('es', 'en');
    failNetwork(h);

    const { response } = await navigate(handlers, `${ORIGIN}/profile`);

    expect(await response.text()).toBe('screen-en');
  });

  it('a stale copy of the screen left in docs by the 2a worker is not served from there', async () => {
    await h.fake.seed(DOCS_CACHE, ES_SCREEN, 'old-docs-screen', HTML);
    failNetwork(h);

    const { response } = await navigate(h.create(), PRODUCTS);

    expect(response.type).toBe('error');
  });

  it('no screen and no copy at all: the navigation fails as it did before there was a screen', async () => {
    failNetwork(h);

    expect((await navigate(h.create(), PRODUCTS)).response.type).toBe('error');
    expect((await navigate(h.create(), DASHBOARD)).response.type).toBe('error');
  });

  it('serving the screen does not mark the page as a saved copy', async () => {
    await seedScreens('es');
    failNetwork(h);

    const handlers = h.create();

    await navigate(handlers, DASHBOARD, 'client-1');

    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({ fromCache: false, savedAt: null });
  });

  it('the screen cache read is done with ignoreVary', async () => {
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', { ...HTML, vary: 'RSC' });
    failNetwork(h);

    const { response } = await navigate(h.create(), PRODUCTS);

    expect(await response.text()).toBe('screen-es');
  });
});

describe('handlePrivateDocument: the 10 second cap', () => {
  async function startPrivate(url: string) {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const event = makeFetchEvent(makeRequest(url), 'client-1');

    handlers.handleFetch(event);
    await flush();

    return { handlers, event, network };
  }

  it('the timer is PRIVATE_NETWORK_TIMEOUT_MS (10 s) and is cancelled when the network answers first', async () => {
    h.fetchImpl.current = async () => htmlResponse('<html>products</html>');

    const { response } = await navigate(h.create(), PRODUCTS);

    expect(PRIVATE_NETWORK_TIMEOUT_MS).toBe(10000);
    expect(await response.text()).toBe('<html>products</html>');
    expect(h.timers).toHaveLength(1);
    expect(h.timers[0].ms).toBe(10000);
    expect(h.timers[0].cancelled).toBe(true);
  });

  it('timer fires with a saved operations copy (store home): serves the copy', async () => {
    const { handlers, event } = await startPrivate(STORE_HOME);

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations-copy', HTML);
    h.timers[0].callback();

    expect(await (await event.response()).text()).toBe('operations-copy');
  });

  it('timer fires with only the screen saved: serves the screen', async () => {
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);

    const { event } = await startPrivate(PRODUCTS);

    h.timers[0].callback();

    expect(await (await event.response()).text()).toBe('screen-es');
  });

  it('timer fires with nothing saved: waits for the slow answer', async () => {
    const { event, network } = await startPrivate(PRODUCTS);

    h.timers[0].callback();
    network.resolve(htmlResponse('<html>slow products</html>'));

    expect(await (await event.response()).text()).toBe('<html>slow products</html>');
  });

  it('timer fires with nothing saved and the request then fails: the navigation fails', async () => {
    const { event, network } = await startPrivate(PRODUCTS);

    h.timers[0].callback();
    network.reject(new TypeError('offline'));

    let failed = false;

    try {
      await event.response();
    } catch {
      failed = true;
    }

    expect(failed).toBe(true);
  });

  it('the late answer after the cap does not leave an unhandled rejection or save anything', async () => {
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);

    const { event, network } = await startPrivate(PRODUCTS);

    h.timers[0].callback();
    await event.response();
    network.reject(new TypeError('offline'));
    await flush();
    await event.settle();

    expect(h.fake.urls(SCREEN_CACHE)).toEqual([ES_SCREEN]);
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
    expect(h.fake.urls(META_CACHE)).toEqual([]);
  });
});

describe('store home falls back to the saved operations page', () => {
  it('with an owner recorded and operations saved: serves operations, noted as a saved copy', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations-copy', { ...HTML, [SAVED_AT_HEADER]: NOW_ISO });
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, STORE_HOME, 'client-1');

    expect(await response.text()).toBe('operations-copy');
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({ fromCache: true, savedAt: NOW_ISO });
  });

  it('works with a trailing slash and in the other locale', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/en/stores/tienda/operations`, 'operations-en', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, `${ORIGIN}/en/stores/tienda/`);

    expect(await response.text()).toBe('operations-en');
  });

  it('without an owner recorded (an employee device): the screen, never the saved operations page', async () => {
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations-copy', HTML);
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);
    failNetwork(h);

    const { response } = await navigate(h.create(), STORE_HOME);

    expect(await response.text()).toBe('screen-es');
  });

  it('with an owner but nothing saved for that store: the screen', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, `${ORIGIN}/es/stores/otra`);

    expect(await response.text()).toBe('screen-es');
  });

  it('a deeper private route (products) is never answered with operations', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations-copy', HTML);
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, PRODUCTS);

    expect(await response.text()).toBe('screen-es');
  });

  it('with network the store home is an allowed page: a 200 is answered and SAVED under its own key', async () => {
    h.fetchImpl.current = async () => htmlResponse('<html>home</html>');

    const { response } = await navigate(h.create(), STORE_HOME);

    expect(await response.text()).toBe('<html>home</html>');
    expect(h.fake.urls(DOCS_CACHE)).toEqual([STORE_HOME]);
    expect(h.fake.headersOf(DOCS_CACHE, STORE_HOME)?.get(SAVED_AT_HEADER)).toBe(NOW_ISO);
  });

  it('the owner redirect (opaqueredirect) is passed through as is and NOTHING is saved', async () => {
    h.fetchImpl.current = async () => opaqueRedirect();

    const { response } = await navigate(h.create(), STORE_HOME);

    expect(response.type).toBe('opaqueredirect');
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('a redirected response (the login page) is never saved under the store home', async () => {
    h.fetchImpl.current = async () => redirectedResponse();

    await navigate(h.create(), STORE_HOME);

    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });
});

describe('store home of an employee: the own copy is served without network', () => {
  it('serves the saved home (its own copy), noted as a saved copy', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'emp-1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home-copy', { ...HTML, [SAVED_AT_HEADER]: NOW_ISO });
    failNetwork(h);

    const { response } = await navigate(handlers, STORE_HOME, 'client-1');

    expect(await response.text()).toBe('home-copy');
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'client-1')).toEqual({ fromCache: true, savedAt: NOW_ISO });
  });

  it('with both copies saved, the home wins over operations (an employee gets what an employee saw)', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home-copy', HTML);
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations-copy', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, STORE_HOME);

    expect(await response.text()).toBe('home-copy');
  });

  it('an owner (no home copy, operations saved) falls to operations', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations-copy', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, STORE_HOME);

    expect(await response.text()).toBe('operations-copy');
  });

  it('the 6 s timer with a saved home copy serves the copy', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'emp-1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home-copy', HTML);

    const event = makeFetchEvent(makeRequest(STORE_HOME), 'client-1');

    handlers.handleFetch(event);
    await flush();

    expect(h.timers[0].ms).toBe(NETWORK_TIMEOUT_MS);
    h.timers[0].callback();

    expect(await (await event.response()).text()).toBe('home-copy');
  });

  it('works in the other locale', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'emp-1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/en/stores/tienda`, 'home-en', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, `${ORIGIN}/en/stores/tienda`);

    expect(await response.text()).toBe('home-en');
  });

  it('nothing saved for that store: the screen, never another store\'s home', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'emp-1', locale: 'es' });
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/es/stores/otra`, 'other-home', HTML);
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'screen-es', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, STORE_HOME);

    expect(await response.text()).toBe('screen-es');
  });

  it('PRECACHE_DOCS saves the home (200) and reports the owner redirect as skipped: redirect', async () => {
    const saved = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [STORE_HOME] })) as PrecacheResult;

    expect(saved).toEqual({ saved: [STORE_HOME], skipped: [] });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([STORE_HOME]);

    h.fetchImpl.current = async () => opaqueRedirect();
    const redirected = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [`${ORIGIN}/es/stores/otra`] })) as PrecacheResult;

    expect(redirected.skipped).toEqual([{ url: `${ORIGIN}/es/stores/otra`, reason: 'redirect' }]);
  });
});

describe('/new-sale is an allowed page', () => {
  const NEW_SALE = `${ORIGIN}/es/new-sale`;

  it('with network: answered and saved', async () => {
    h.fetchImpl.current = async () => htmlResponse('<html>pos</html>');

    const { response } = await navigate(h.create(), NEW_SALE);

    expect(await response.text()).toBe('<html>pos</html>');
    expect(h.fake.urls(DOCS_CACHE)).toEqual([NEW_SALE]);
  });

  it('without network: the saved copy', async () => {
    const handlers = h.create();

    await h.fake.seed(DOCS_CACHE, NEW_SALE, 'pos-copy', HTML);
    failNetwork(h);

    const { response } = await navigate(handlers, NEW_SALE);

    expect(await response.text()).toBe('pos-copy');
  });

  it('a redirect to login is not saved', async () => {
    h.fetchImpl.current = async () => opaqueRedirect();

    await navigate(h.create(), NEW_SALE);

    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('a sub-path of /new-sale is not allowed', async () => {
    const result = (await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [`${NEW_SALE}/x`] })) as PrecacheResult;

    expect(result.skipped.map((item) => item.reason)).toEqual(['not-allowed']);
  });
});

describe('storeDocument: the sibling home of the same store is deleted when one is saved (a role change)', () => {
  const EN_OPERATIONS = `${ORIGIN}/en/stores/tienda/operations`;
  const EN_HOME = `${ORIGIN}/en/stores/tienda`;
  const OTHER_HOME = `${ORIGIN}/es/stores/otra`;
  const OTHER_OPERATIONS = `${ORIGIN}/es/stores/otra/operations`;

  it('saving operations (an owner now) deletes the old home of that store in BOTH languages, and only that', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'old-home', HTML);
    await h.fake.seed(DOCS_CACHE, EN_HOME, 'old-home-en', HTML);
    await h.fake.seed(DOCS_CACHE, OTHER_HOME, 'other-home', HTML);
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'dash', HTML);

    await navigate(h.create(), OPERATIONS);

    expect(h.fake.urls(DOCS_CACHE).sort()).toEqual([OPERATIONS, OTHER_HOME, DASHBOARD].sort());
  });

  it('saving the home (an employee now) deletes the old operations page of that store in both languages, and only that', async () => {
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'old-operations', HTML);
    await h.fake.seed(DOCS_CACHE, EN_OPERATIONS, 'old-operations-en', HTML);
    await h.fake.seed(DOCS_CACHE, OTHER_OPERATIONS, 'other-operations', HTML);

    await navigate(h.create(), STORE_HOME);

    expect(h.fake.urls(DOCS_CACHE).sort()).toEqual([STORE_HOME, OTHER_OPERATIONS].sort());
  });

  it('the same happens when the page is saved by the preload (PRECACHE_DOCS)', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'old-home', HTML);

    await sendMessage(h.create(), { type: 'PRECACHE_DOCS', urls: [OPERATIONS] });

    expect(h.fake.urls(DOCS_CACHE)).toEqual([OPERATIONS]);
  });

  it('saving the dashboard or the POS deletes nothing else', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', HTML);
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations', HTML);

    await navigate(h.create(), DASHBOARD);
    await navigate(h.create(), `${ORIGIN}/es/new-sale`);

    expect(h.fake.urls(DOCS_CACHE).sort()).toEqual([DASHBOARD, OPERATIONS, STORE_HOME, `${ORIGIN}/es/new-sale`].sort());
  });

  it('a response that is not saved (redirect) deletes nothing', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', HTML);
    h.fetchImpl.current = async () => opaqueRedirect();

    await navigate(h.create(), OPERATIONS);

    expect(h.fake.urls(DOCS_CACHE)).toEqual([STORE_HOME]);
  });

  it('CLEAR_DOCS empties the home and operations copies of every store and language', async () => {
    const handlers = h.create();

    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', HTML);
    await h.fake.seed(DOCS_CACHE, EN_HOME, 'home-en', HTML);
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations', HTML);
    await h.fake.seed(DOCS_CACHE, `${ORIGIN}/es/new-sale`, 'pos', HTML);

    await sendMessage(handlers, { type: 'CLEAR_DOCS' });

    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });
});

describe('DELETE_DOCS', () => {
  const EN_HOME = `${ORIGIN}/en/stores/tienda`;
  const EN_OPERATIONS = `${ORIGIN}/en/stores/tienda/operations`;
  const OTHER_HOME = `${ORIGIN}/es/stores/otra`;
  const T1 = '2026-12-05T10:00:00.000Z';
  const T2 = '2026-12-05T11:00:00.000Z';
  const T3 = '2026-12-05T12:00:00.000Z';
  const saved = (savedAt: string) => ({ ...HTML, [SAVED_AT_HEADER]: savedAt });
  const serveEntry = (clientId: string) => `${ORIGIN}/meta/serve/${clientId}`;

  it('deletes only the requested copies from the docs cache and answers how many', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations', saved(T1));
    await h.fake.seed(DOCS_CACHE, OTHER_HOME, 'other', saved(T1));
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'dash', saved(T1));

    const answer = await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: ['/es/stores/tienda', '/es/stores/tienda/operations'] });

    expect(answer).toEqual({ deleted: 2 });
    expect(h.fake.urls(DOCS_CACHE).sort()).toEqual([DASHBOARD, OTHER_HOME].sort());
  });

  it('accepts absolute URLs of its own origin and both languages', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));
    await h.fake.seed(DOCS_CACHE, EN_HOME, 'home-en', saved(T1));
    await h.fake.seed(DOCS_CACHE, EN_OPERATIONS, 'ops-en', saved(T1));

    const answer = await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: [STORE_HOME, EN_HOME, EN_OPERATIONS] });

    expect(answer).toEqual({ deleted: 3 });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
  });

  it('a URL with no saved copy counts for nothing and the others still go', async () => {
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations', saved(T1));

    expect(await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: [STORE_HOME, OPERATIONS] })).toEqual({ deleted: 1 });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
  });

  it('validates like PRECACHE_DOCS: another origin and pages that are not allowed are ignored', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'dash', saved(T1));
    // Same path on another origin must not reach the copy of this origin.
    const answer = await sendMessage(h.create(), {
      type: 'DELETE_DOCS',
      urls: ['https://evil.test/es/stores/tienda', 'https://evil.test/es/dashboard', '/es/login', '/api/health', '/_next/static/a.js'],
    });

    expect(answer).toEqual({ deleted: 0 });
    expect(h.fake.urls(DOCS_CACHE).sort()).toEqual([DASHBOARD, STORE_HOME].sort());
  });

  it('never deletes the "no connection" screen, which has its own cache', async () => {
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'offline', HTML);
    await h.fake.seed(DOCS_CACHE, ES_SCREEN, 'stray', saved(T1));

    const answer = await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: ['/es/offline'] });

    expect(answer).toEqual({ deleted: 0 });
    expect(h.fake.urls(SCREEN_CACHE)).toEqual([ES_SCREEN]);
    expect(h.fake.urls(DOCS_CACHE)).toEqual([ES_SCREEN]);
  });

  it('an invalid URL is ignored and does not stop the valid ones', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));

    const answer = await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: ['http://', 'http://[bad', STORE_HOME] });

    expect(answer).toEqual({ deleted: 1 });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
  });

  it('urls that is not an array is treated as empty', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));

    expect(await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: 'nope' })).toEqual({ deleted: 0 });
    expect(h.fake.urls(DOCS_CACHE)).toEqual([STORE_HOME]);
  });

  it('does not touch the other caches (static, images, screens, owner)', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'SET_OWNER', ownerId: 'u1', locale: 'es' });
    await h.fake.seed(STATIC_CACHE, `${ORIGIN}/_next/static/a.js`, 'js');
    await h.fake.seed(IMAGES_CACHE, `${ORIGIN}/img/a.png`, 'png');
    await h.fake.seed(SCREEN_CACHE, ES_SCREEN, 'offline', HTML);
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));

    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [STORE_HOME] });

    expect(h.fake.urls(STATIC_CACHE)).toEqual([`${ORIGIN}/_next/static/a.js`]);
    expect(h.fake.urls(IMAGES_CACHE)).toEqual([`${ORIGIN}/img/a.png`]);
    expect(h.fake.urls(SCREEN_CACHE)).toEqual([ES_SCREEN]);
    expect(h.fake.urls(META_CACHE)).toContain(`${ORIGIN}/meta/owner`);
  });

  it('removes the served-copy notes whose savedAt matches a deleted copy, and only those', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));
    await h.fake.seed(DOCS_CACHE, OPERATIONS, 'operations', saved(T2));
    await h.fake.seed(DOCS_CACHE, DASHBOARD, 'dash', saved(T3));
    await h.fake.seed(META_CACHE, `${ORIGIN}/meta/owner`, JSON.stringify({ ownerId: 'u1', locale: 'es' }));
    await h.fake.seed(META_CACHE, serveEntry('c-home'), JSON.stringify({ savedAt: T1 }));
    await h.fake.seed(META_CACHE, serveEntry('c-ops'), JSON.stringify({ savedAt: T2 }));
    await h.fake.seed(META_CACHE, serveEntry('c-dash'), JSON.stringify({ savedAt: T3 }));
    await h.fake.seed(META_CACHE, serveEntry('c-null'), JSON.stringify({ savedAt: null }));
    await h.fake.seed(META_CACHE, serveEntry('c-broken'), 'not json');

    const handlers = h.create();

    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [STORE_HOME, OPERATIONS] });

    expect(h.fake.urls(META_CACHE).sort()).toEqual(
      [`${ORIGIN}/meta/owner`, serveEntry('c-dash'), serveEntry('c-null'), serveEntry('c-broken')].sort()
    );
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'c-dash')).toEqual({ fromCache: true, savedAt: T3 });
    expect(await sendMessage(handlers, { type: 'GET_SERVE_INFO' }, 'c-home')).toEqual({ fromCache: false, savedAt: null });
  });

  it('leaves the notes alone when the deleted copies had no savedAt', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', HTML);
    await h.fake.seed(META_CACHE, serveEntry('c1'), JSON.stringify({ savedAt: null }));
    await h.fake.seed(META_CACHE, serveEntry('c2'), JSON.stringify({ savedAt: T1 }));

    await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: [STORE_HOME] });

    expect(h.fake.urls(META_CACHE).sort()).toEqual([serveEntry('c1'), serveEntry('c2')]);
  });

  it('does not fail when the docs or meta cache do not exist', async () => {
    expect(await sendMessage(h.create(), { type: 'DELETE_DOCS', urls: [STORE_HOME] })).toEqual({ deleted: 0 });
    expect(h.fake.names()).not.toContain(DOCS_CACHE);
  });

  it('raises the generation once when there is something to forget', async () => {
    const handlers = h.create();
    const before = handlers.getGeneration();

    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [STORE_HOME] });

    expect(handlers.getGeneration()).toBe(before + 1);
  });

  it('with no valid URL it answers {deleted: 0} and does NOT raise the generation', async () => {
    await h.fake.seed(DOCS_CACHE, STORE_HOME, 'home', saved(T1));

    const handlers = h.create();
    const before = handlers.getGeneration();

    expect(await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [] })).toEqual({ deleted: 0 });
    expect(await sendMessage(handlers, { type: 'DELETE_DOCS', urls: ['https://evil.test/es/stores/tienda', 'x:', '/es/login'] })).toEqual({
      deleted: 0,
    });
    expect(handlers.getGeneration()).toBe(before);
    expect(h.fake.urls(DOCS_CACHE)).toEqual([STORE_HOME]);
  });

  it('a call with no valid URL does not cut a PRECACHE_DOCS in flight', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const precache = sendMessage(handlers, { type: 'PRECACHE_DOCS', urls: [DASHBOARD] });

    await flush();
    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [] });
    network.resolve(htmlResponse());

    expect(((await precache) as PrecacheResult).saved).toEqual([DASHBOARD]);
    expect(h.fake.urls(DOCS_CACHE)).toEqual([DASHBOARD]);
  });

  it('PRECACHE_DOCS in flight and DELETE_DOCS: the download that comes back is not saved again', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const precache = sendMessage(handlers, { type: 'PRECACHE_DOCS', urls: [STORE_HOME, OPERATIONS] });

    await flush();
    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [STORE_HOME, OPERATIONS] });
    network.resolve(htmlResponse());

    const result = (await precache) as PrecacheResult;

    expect(result.saved).toEqual([]);
    expect(result.skipped.map((item) => item.reason)).toEqual(['cleared', 'cleared']);
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
  });

  it('a navigation in flight when its copy is deleted: the page is served but not saved again', async () => {
    const network = defer<Response>();

    h.fetchImpl.current = () => network.promise;

    const handlers = h.create();
    const event = makeFetchEvent(makeRequest(OPERATIONS));

    handlers.handleFetch(event);
    await flush();
    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [OPERATIONS] });
    network.resolve(htmlResponse('<html>ops</html>'));

    expect(await (await event.response()).text()).toBe('<html>ops</html>');
    await event.settle();
    expect(h.fake.urls(DOCS_CACHE)).toEqual([]);
  });

  it('after the delete, a new navigation saves the page again (the generation only stops older work)', async () => {
    const handlers = h.create();

    await sendMessage(handlers, { type: 'DELETE_DOCS', urls: [OPERATIONS] });
    await navigate(handlers, OPERATIONS);

    expect(h.fake.urls(DOCS_CACHE)).toEqual([OPERATIONS]);
  });
});
