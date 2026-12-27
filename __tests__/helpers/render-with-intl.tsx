/**
 * Drop-in replacement for `@testing-library/react`.
 *
 * Components read their texts with `useTranslations`, which throws without a
 * `NextIntlClientProvider`, and use `useRouter` / `usePathname` / `useSearchParams` from
 * `next/navigation`, which throw without the app router. `render` here wraps what it renders in
 * both: the provider with the real Spanish messages (a test sees the same texts the app does), the
 * router contexts with a no-op router at `/`, and nuqs' testing adapter for URL state. Everything else is re-exported as is.
 */

import { render as rtlRender } from '@testing-library/react';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { PathnameContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { NextIntlClientProvider } from 'next-intl';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';

import messages from '@/messages/es.json';

import type { RenderOptions } from '@testing-library/react';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ReactElement, ReactNode } from 'react';

export * from '@testing-library/react';

const noop = () => {};
const testRouter: AppRouterInstance = {
  back: noop,
  forward: noop,
  refresh: noop,
  push: noop,
  replace: noop,
  prefetch: noop,
  bfcacheId: '',
};
const testSearchParams = new URLSearchParams();

interface RenderWithIntlOptions extends Omit<RenderOptions, 'wrapper'> {
  /** What `usePathname()` returns from next/navigation (default "/"). */
  pathname?: string;
  /** What `useSearchParams()` returns from next/navigation (default none). */
  searchParams?: URLSearchParams;
  /**
   * URL state for nuqs: the search params the page starts with, a callback for each URL update, and
   * `hasMemory` to keep the updates (like a real URL) instead of going back to `searchParams`.
   */
  nuqs?: { searchParams?: Record<string, string>; onUrlUpdate?: (event: { queryString: string }) => void; hasMemory?: boolean };
}

type WrapperOptions = Pick<RenderWithIntlOptions, 'nuqs' | 'pathname' | 'searchParams'>;

function createWrapper(wrapperOptions: WrapperOptions) {
  return function IntlWrapper({ children }: { children: ReactNode }) {
    return <IntlProviders {...wrapperOptions}>{children}</IntlProviders>;
  };
}

function IntlProviders({
  children,
  nuqs,
  pathname = '/',
  searchParams = testSearchParams,
}: WrapperOptions & { children: ReactNode }) {
  return (
    <AppRouterContext.Provider value={testRouter}>
      <PathnameContext.Provider value={pathname}>
        <SearchParamsContext.Provider value={searchParams}>
          <NuqsTestingAdapter searchParams={nuqs?.searchParams} onUrlUpdate={nuqs?.onUrlUpdate} hasMemory={nuqs?.hasMemory}>
            <NextIntlClientProvider locale="es" messages={messages} timeZone="America/Argentina/Buenos_Aires">
              {children}
            </NextIntlClientProvider>
          </NuqsTestingAdapter>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}

export function render(ui: ReactElement, { nuqs, pathname, searchParams, ...options }: RenderWithIntlOptions = {}) {
  return rtlRender(ui, { wrapper: createWrapper({ nuqs, pathname, searchParams }), ...options });
}
