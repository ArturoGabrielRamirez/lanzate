/**
 * unregisterServiceWorkerAndCaches Tests (development cleanup)
 *
 * `bun dev` on the same origin where `bun start` ran must not keep serving an old worker or old caches. The spec
 * (4.5, step 1) says it removes the `lanzate-*` caches: every cache this feature creates, which since stage 2b
 * includes `lanzate-offline-<BUILD_ID>` (the "no connection" screens).
 */

import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { createFakeCacheStorage, type FakeCacheStorage } from '@/__tests__/helpers/fake-cache-storage';
import {
  DOCS_CACHE,
  IMAGES_CACHE,
  META_CACHE,
  OFFLINE_SCREEN_CACHE_PREFIX,
  STATIC_CACHE_PREFIX,
} from '@/features/offline/constants/offline.constants';
import { unregisterServiceWorkerAndCaches } from '@/features/offline/utils/register-service-worker';

const original = Object.getOwnPropertyDescriptor(window.navigator, 'serviceWorker');
const globals = globalThis as unknown as { caches?: CacheStorage };
const originalCaches = globals.caches;
let fake: FakeCacheStorage;
let unregistered: number;

beforeEach(async () => {
  fake = createFakeCacheStorage();
  unregistered = 0;
  globals.caches = fake.storage;
  Object.defineProperty(window.navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistrations: async () => [
        {
          unregister: async () => {
            unregistered += 1;

            return true;
          },
        },
      ],
    },
  });

  await fake.seed(`${STATIC_CACHE_PREFIX}b1`, 'https://x/a', 'x');
  await fake.seed(DOCS_CACHE, 'https://x/a', 'x');
  await fake.seed(IMAGES_CACHE, 'https://x/a', 'x');
  await fake.seed(META_CACHE, 'https://x/a', 'x');
  await fake.seed(`${OFFLINE_SCREEN_CACHE_PREFIX}b1`, 'https://x/es/offline', 'x');
  await fake.seed('unrelated-cache', 'https://x/a', 'x');
});

afterEach(() => {
  globals.caches = originalCaches;
  if (original) {
    Object.defineProperty(window.navigator, 'serviceWorker', original);
  } else {
    delete (window.navigator as unknown as Record<string, unknown>).serviceWorker;
  }
});

describe('unregisterServiceWorkerAndCaches', () => {
  it('unregisters the workers and deletes static, docs, images and meta caches; unrelated ones stay', async () => {
    await unregisterServiceWorkerAndCaches();

    expect(unregistered).toBe(1);
    expect(fake.names()).not.toContain(`${STATIC_CACHE_PREFIX}b1`);
    expect(fake.names()).not.toContain(DOCS_CACHE);
    expect(fake.names()).not.toContain(IMAGES_CACHE);
    expect(fake.names()).not.toContain(META_CACHE);
    expect(fake.names()).toContain('unrelated-cache');
  });

  it('also deletes the offline screens cache (lanzate-offline-<BUILD_ID>)', async () => {
    await unregisterServiceWorkerAndCaches();

    expect(fake.names()).not.toContain(`${OFFLINE_SCREEN_CACHE_PREFIX}b1`);
  });
});
