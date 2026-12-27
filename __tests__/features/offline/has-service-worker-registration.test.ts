/**
 * hasServiceWorkerRegistration Tests
 *
 * `navigator.serviceWorker` is replaced by a fake. With no worker a `null` answer to a message means "nothing to do";
 * with one it means "failed".
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { hasServiceWorkerRegistration } from '@/features/offline/utils/has-service-worker-registration';

const original = Object.getOwnPropertyDescriptor(window.navigator, 'serviceWorker');

function install(value: unknown) {
  Object.defineProperty(window.navigator, 'serviceWorker', { configurable: true, value });
}

afterEach(() => {
  if (original) {
    Object.defineProperty(window.navigator, 'serviceWorker', original);
  } else {
    delete (window.navigator as unknown as Record<string, unknown>).serviceWorker;
  }
});

describe('hasServiceWorkerRegistration', () => {
  it('the browser has no serviceWorker in navigator: false', async () => {
    delete (window.navigator as unknown as Record<string, unknown>).serviceWorker;

    expect(await hasServiceWorkerRegistration()).toBe(false);
  });

  it('no registration: false', async () => {
    install({ getRegistration: async () => undefined });

    expect(await hasServiceWorkerRegistration()).toBe(false);
  });

  it('with a registration: true', async () => {
    install({ getRegistration: async () => ({}) });

    expect(await hasServiceWorkerRegistration()).toBe(true);
  });

  it('getRegistration rejects: false', async () => {
    install({
      getRegistration: async () => {
        throw new Error('denied');
      },
    });

    expect(await hasServiceWorkerRegistration()).toBe(false);
  });
});
