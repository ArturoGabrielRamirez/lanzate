/**
 * Router and pathname a test can drive, without mocking `next-intl` or `@/i18n/navigation`.
 *
 * `render-with-intl` gives a no-op router at "/". When a test needs to see `router.push(...)` or to
 * change the route while mounted (the "store ready" screen releases its turn when the route changes),
 * wrap the UI in `NavigationHarness`: it provides the same Next contexts, one level inside, with a
 * router spy and a pathname held in state. `@/i18n/navigation` reads both through `next/navigation`.
 */

import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import { useEffect, useState } from 'react';

import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { ReactNode } from 'react';

export function createRouterSpy(push: (href: string) => void): AppRouterInstance {
  const noop = () => {};
  return { back: noop, forward: noop, refresh: noop, push, replace: noop, prefetch: noop, bfcacheId: '' };
}

export function NavigationHarness({
  router,
  initialPathname,
  onReady,
  children,
}: {
  router: AppRouterInstance;
  initialPathname: string;
  /** Receives the function that changes the pathname; call it inside `act`. */
  onReady: (setPathname: (next: string) => void) => void;
  children: ReactNode;
}) {
  const [pathname, setPathname] = useState(initialPathname);
  useEffect(() => {
    onReady(setPathname);
  }, [onReady]);

  return (
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value={pathname}>{children}</PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}
