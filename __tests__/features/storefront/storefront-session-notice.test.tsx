/**
 * StorefrontSessionNotice Tests
 *
 * The store session handoff leaves a one-time notice in `?auth_notice=` when it
 * cannot sign the buyer in. The component shows one toast for each of the four
 * known values (Spanish and English), shows it once, ignores any other value
 * without touching the address, and removes the parameter with `router.replace`
 * keeping the rest of the query. `sonner` is mocked (one process per file, so
 * the mock does not leak); the router is a spy provided through the app router
 * context, so `next/navigation` itself is not mocked.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { NextIntlClientProvider } from 'next-intl';

const toastErrors: string[] = [];
mock.module('sonner', () => ({
  toast: { success: () => {}, error: (message: string) => toastErrors.push(message) },
}));

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { StorefrontSessionNotice } from '@/features/storefront/components/storefront-session-notice';
import enMessages from '@/messages/en.json';
import esMessages from '@/messages/es.json';

import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ReactNode } from 'react';

const replaceCalls: string[] = [];
const spyRouter: AppRouterInstance = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: (href: string) => void replaceCalls.push(href),
  prefetch: () => {},
  bfcacheId: '',
};

function WithSpyRouter({ children }: { children: ReactNode }) {
  return <AppRouterContext.Provider value={spyRouter}>{children}</AppRouterContext.Provider>;
}

function renderNotice(query: string, pathname = '/es') {
  return render(
    <WithSpyRouter>
      <StorefrontSessionNotice />
    </WithSpyRouter>,
    { pathname, searchParams: new URLSearchParams(query) },
  );
}

const ES = esMessages.storefront.sessionNotice;
const EN = enMessages.storefront.sessionNotice;

const NOTICES = [
  ['store_session_expired', 'expired'],
  ['store_session_failed', 'failed'],
  ['store_session_unavailable', 'unavailable'],
  ['store_session_wait', 'wait'],
] as const;

beforeEach(() => {
  toastErrors.length = 0;
  replaceCalls.length = 0;
});
afterEach(cleanup);

describe('StorefrontSessionNotice - shows each notice', () => {
  it.each(NOTICES)('%s shows its Spanish text once', (value, key) => {
    const { container } = renderNotice(`auth_notice=${value}`);

    expect(toastErrors).toEqual([ES[key]]);
    // It paints nothing of its own
    expect(container.innerHTML).toBe('');
  });

  it.each(NOTICES)('%s shows its English text once ("Log in")', (value, key) => {
    render(
      <NextIntlClientProvider locale="en" messages={enMessages} timeZone="America/Argentina/Buenos_Aires">
        <WithSpyRouter>
          <StorefrontSessionNotice />
        </WithSpyRouter>
      </NextIntlClientProvider>,
      { pathname: '/en', searchParams: new URLSearchParams(`auth_notice=${value}`) },
    );

    expect(toastErrors).toEqual([EN[key]]);
    expect(EN[key]).not.toBe(ES[key]);
  });

  it('English texts say "Log in" like the button of the store, when they mention the button', () => {
    for (const key of ['expired', 'failed', 'wait'] as const) {
      expect(EN[key]).toContain('Log in');
      expect(EN[key]).not.toContain('Sign in');
    }
  });

  it('shows the toast once even if the effect runs again with the same value', () => {
    const { rerender } = renderNotice('auth_notice=store_session_failed');
    rerender(
      <WithSpyRouter>
        <StorefrontSessionNotice />
      </WithSpyRouter>,
    );

    expect(toastErrors).toHaveLength(1);
  });
});

describe('StorefrontSessionNotice - cleans the address', () => {
  it('removes the parameter with router.replace', () => {
    renderNotice('auth_notice=store_session_failed', '/es/s/test');
    expect(replaceCalls).toEqual(['/es/s/test']);
  });

  it('keeps the rest of the query in order', () => {
    renderNotice('a=1&auth_notice=store_session_expired&b=2', '/es/s/test/products');
    expect(replaceCalls).toEqual(['/es/s/test/products?a=1&b=2']);
  });
});

describe('StorefrontSessionNotice - does nothing', () => {
  it('without the parameter: no toast and no replace', () => {
    renderNotice('a=1');
    expect(toastErrors).toEqual([]);
    expect(replaceCalls).toEqual([]);
  });

  it('with an empty query: no toast and no replace', () => {
    renderNotice('');
    expect(toastErrors).toEqual([]);
    expect(replaceCalls).toEqual([]);
  });

  it.each(['something_else', '', 'STORE_SESSION_FAILED', 'store_session_failed ', 'toString', '__proto__', 'constructor'])(
    'ignores the unknown value %p: no toast and the address stays as it is',
    (value) => {
      renderNotice(`a=1&auth_notice=${encodeURIComponent(value)}`);
      expect(toastErrors).toEqual([]);
      expect(replaceCalls).toEqual([]);
    },
  );

  it('does not react to a similar parameter name', () => {
    renderNotice('AUTH_NOTICE=store_session_failed&x=auth_notice');
    expect(toastErrors).toEqual([]);
    expect(replaceCalls).toEqual([]);
  });
});

describe('storefront.sessionNotice messages', () => {
  it.each(['expired', 'failed', 'unavailable', 'wait'] as const)('%s exists in Spanish and English and is not empty', (key) => {
    expect(esMessages.storefront.sessionNotice[key]).toBeString();
    expect(esMessages.storefront.sessionNotice[key].length).toBeGreaterThan(0);
    expect(enMessages.storefront.sessionNotice[key]).toBeString();
    expect(enMessages.storefront.sessionNotice[key].length).toBeGreaterThan(0);
  });

  it('both languages have exactly the same four keys', () => {
    expect(Object.keys(esMessages.storefront.sessionNotice).sort()).toEqual(['expired', 'failed', 'unavailable', 'wait']);
    expect(Object.keys(enMessages.storefront.sessionNotice).sort()).toEqual(['expired', 'failed', 'unavailable', 'wait']);
  });
});
