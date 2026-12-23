/**
 * PrivateShell Tests
 *
 * The shell starts everything that does not depend on the user (terms, headers, onboarding
 * translations) together with the auth check, and runs the subscription and first-store reads
 * together after the gates. These tests pin that the gates still decide in the same order with
 * the same redirects, that the independent reads really start before `requireAuth` finishes, and
 * that a redirect never leaves an unhandled rejection behind.
 *
 * The module's imports are replaced one by one (the shell is never rendered, only called), so no
 * barrel of `@/features/...` loads for real.
 */

import { beforeEach, describe, expect, it, mock } from 'bun:test';

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void };

function defer<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface FakeUser {
  id: string;
  email: string;
  isAnonymized: boolean;
  pendingDeletion: boolean;
  termsOutdated: boolean;
}

const baseUser: FakeUser = {
  id: 'user-1',
  email: 'a@b.c',
  isAnonymized: false,
  pendingDeletion: false,
  termsOutdated: false,
};

const state = {
  pathname: '/es/new-sale',
  requireAuth: mock(async (): Promise<{ dbUser: FakeUser }> => ({ dbUser: baseUser })),
  getLegalContent: mock(async (): Promise<{ version: string } | null> => ({ version: '1' })),
  headers: mock(async () => ({ get: (name: string) => (name === 'x-pathname' ? state.pathname : null) })),
  getTranslations: mock(async () => (key: string) => key),
  getSubscription: mock(async (): Promise<{ accountType: string } | null> => ({ accountType: 'FREE' })),
  getFirstStoreId: mock(async (): Promise<string | null> => 'store-1'),
  hasEmployeeStore: mock(async (): Promise<boolean> => false),
  onboardingArgs: null as { copy?: Record<string, unknown>; hasAnyStore?: unknown } | null,
};

mock.module('next/headers', () => ({ headers: (...args: unknown[]) => (state.headers as (...a: unknown[]) => unknown)(...args) }));
mock.module('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
mock.module('next-intl/server', () => ({ getTranslations: (...args: unknown[]) => (state.getTranslations as (...a: unknown[]) => unknown)(...args) }));
mock.module('@/features/access/components', () => ({ AccessManagerProvider: () => null }));
mock.module('@/features/access/constants', () => ({ ROLE_PERMISSION_MAP: {} }));
mock.module('@/features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel', () => ({ AiAssistantPanel: () => null }));
mock.module('@/features/ai-assistant/data', () => ({ getFirstStoreIdData: (...args: unknown[]) => (state.getFirstStoreId as (...a: unknown[]) => unknown)(...args) }));
mock.module('@/features/auth/utils', () => ({
  getPathnameWithoutLocale: (path: string) => path.replace(/^\/(es|en)(?=\/|$)/, ''),
  isAllowedDuringPendingDeletion: (path: string) => path.startsWith('/profile/danger'),
  requireAuth: (...args: unknown[]) => (state.requireAuth as (...a: unknown[]) => unknown)(...args),
}));
mock.module('@/features/global/components/floating-nav/floating-nav-bar', () => ({ FloatingNavBar: () => null }));
mock.module('@/features/global/components/keyboard-shortcuts', () => ({ KeyboardShortcutsProvider: () => null }));
mock.module('@/features/global/components/layout/main-content', () => ({ MainContent: () => null }));
mock.module('@/features/global/components/tooltip/tooltip', () => ({ TooltipProvider: () => null }));
mock.module('@/features/global/providers/bottom-nav-provider', () => ({ BottomNavProvider: () => null }));
mock.module('@/features/layout/components', () => ({ DefaultFloatingNavRegistrar: () => null, PrivateHeader: () => null }));
mock.module('@/features/layout/providers/private-header-provider', () => ({ PrivateHeaderProvider: () => null }));
mock.module('@/features/legal/services/get-legal-content.service', () => ({ getLegalContentService: (...args: unknown[]) => (state.getLegalContent as (...a: unknown[]) => unknown)(...args) }));
mock.module('@/features/legal/utils/needs-terms-acceptance', () => ({ needsTermsAcceptance: (user: FakeUser) => user.termsOutdated }));
mock.module('@/features/offline/components/offline-bootstrap', () => ({ OfflineBootstrap: () => null }));
mock.module('@/features/offline/components/offline-freshness-stamp', () => ({ OfflineFreshnessStamp: () => null }));
function ConnectivityProviderFake() {
  return null;
}
function OfflineQueueProviderFake() {
  return null;
}
mock.module('@/features/offline/providers/connectivity-provider', () => ({ ConnectivityProvider: ConnectivityProviderFake }));
mock.module('@/features/offline/providers/offline-queue-provider', () => ({ OfflineQueueProvider: OfflineQueueProviderFake }));
mock.module('@/features/onboarding/components/onboarding-auto-start', () => ({ OnboardingAutoStart: () => null }));
function OnboardingProviderFake() {
  return null;
}
mock.module('@/features/onboarding/components/onboarding-provider', () => ({ OnboardingProvider: OnboardingProviderFake }));
mock.module('@/features/onboarding/constants/build-onboarding-steps', () => ({
  buildOnboardingSteps: (args: { copy?: Record<string, unknown>; hasAnyStore?: unknown }) => {
    state.onboardingArgs = args;
    return [];
  },
}));
mock.module('@/features/employees/data/has-active-employee-store.data', () => ({
  hasActiveEmployeeStoreData: (...args: unknown[]) => (state.hasEmployeeStore as (...a: unknown[]) => unknown)(...args),
}));
mock.module('@/features/onboarding/constants/build-operations-onboarding-steps', () => ({ buildOperationsOnboardingSteps: () => [] }));
mock.module('@/features/profile/utils/deletion-calculator', () => ({ isPendingDeletion: (user: FakeUser) => user.pendingDeletion }));
mock.module('@/features/subscriptions/config', () => ({ DEFAULT_ACCOUNT_TYPE: 'FREE' }));
mock.module('@/features/subscriptions/data', () => ({ getUserSubscriptionData: (...args: unknown[]) => (state.getSubscription as (...a: unknown[]) => unknown)(...args) }));

const { PrivateShell } = await import('@/features/layout/components/private-shell');

async function run() {
  return PrivateShell({ locale: 'es', children: null });
}

async function redirectOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.startsWith('REDIRECT:')) return message.slice('REDIRECT:'.length);
    throw error;
  }
  return 'none';
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  state.pathname = '/es/new-sale';
  state.requireAuth.mockReset().mockImplementation(async () => ({ dbUser: { ...baseUser } }));
  state.getLegalContent.mockReset().mockImplementation(async () => ({ version: '1' }));
  state.headers.mockClear();
  state.getTranslations.mockClear();
  state.getSubscription.mockReset().mockImplementation(async () => ({ accountType: 'FREE' }));
  state.getFirstStoreId.mockReset().mockImplementation(async () => 'store-1');
  state.hasEmployeeStore.mockReset().mockImplementation(async () => false);
  state.onboardingArgs = null;
});

describe('PrivateShell gates', () => {
  it('redirects to login when there is no session', async () => {
    state.requireAuth.mockImplementation(async () => {
      throw new Error('no session');
    });

    expect(await redirectOf(run())).toBe('/es/login');
    expect(state.getSubscription).not.toHaveBeenCalled();
    expect(state.getFirstStoreId).not.toHaveBeenCalled();
  });

  it('redirects an anonymized account to /account-removed without reading its subscription or store', async () => {
    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, isAnonymized: true } }));

    expect(await redirectOf(run())).toBe('/es/account-removed');
    expect(state.getSubscription).not.toHaveBeenCalled();
    expect(state.getFirstStoreId).not.toHaveBeenCalled();
  });

  it('sends a pending deletion outside the allowed routes to /profile/danger', async () => {
    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, pendingDeletion: true } }));

    expect(await redirectOf(run())).toBe('/es/profile/danger');
    expect(state.getSubscription).not.toHaveBeenCalled();
  });

  it('lets a pending deletion through on an allowed route', async () => {
    state.pathname = '/es/profile/danger';
    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, pendingDeletion: true } }));

    expect(await redirectOf(run())).toBe('none');
  });

  it('redirects to /accept-terms carrying the page they were headed to', async () => {
    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, termsOutdated: true } }));

    expect(await redirectOf(run())).toBe('/es/accept-terms?redirect=%2Fnew-sale');
    expect(state.getSubscription).not.toHaveBeenCalled();
  });

  it('keeps the order of decision: anonymized, then pending deletion, then terms', async () => {
    state.requireAuth.mockImplementation(async () => ({
      dbUser: { ...baseUser, isAnonymized: true, pendingDeletion: true, termsOutdated: true },
    }));
    expect(await redirectOf(run())).toBe('/es/account-removed');

    state.requireAuth.mockImplementation(async () => ({
      dbUser: { ...baseUser, pendingDeletion: true, termsOutdated: true },
    }));
    expect(await redirectOf(run())).toBe('/es/profile/danger');
  });
});

describe('PrivateShell parallel reads', () => {
  it('starts terms, headers and translations before requireAuth finishes', async () => {
    const auth = defer<{ dbUser: FakeUser }>();
    state.requireAuth.mockImplementation(() => auth.promise);

    const rendering = run();
    await tick();

    expect(state.getLegalContent).toHaveBeenCalledTimes(1);
    expect(state.headers).toHaveBeenCalledTimes(1);
    expect(state.getTranslations).toHaveBeenCalledTimes(1);
    expect(state.getSubscription).not.toHaveBeenCalled();

    auth.resolve({ dbUser: { ...baseUser } });
    await rendering;
  });

  it('runs the subscription and the first store together, after the gates', async () => {
    const subscription = defer<{ accountType: string } | null>();
    const firstStore = defer<string | null>();
    state.getSubscription.mockImplementation(() => subscription.promise);
    state.getFirstStoreId.mockImplementation(() => firstStore.promise);

    const rendering = run();
    await tick();

    expect(state.getSubscription).toHaveBeenCalledWith('user-1');
    expect(state.getFirstStoreId).toHaveBeenCalledWith('user-1');

    subscription.resolve({ accountType: 'PRO' });
    firstStore.resolve('store-9');
    const tree = (await rendering) as { props: { user: { roles: string[] } } };
    expect(tree.props.user.roles).toEqual(['PRO']);
  });

  it('leaves no unhandled rejection when a gate redirects before an independent read fails', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);

    try {
      state.requireAuth.mockImplementation(async () => {
        throw new Error('no session');
      });
      state.getLegalContent.mockImplementation(async () => {
        throw new Error('terms read failed');
      });
      state.getTranslations.mockImplementation(async () => {
        throw new Error('translations failed');
      });

      expect(await redirectOf(run())).toBe('/es/login');
      await tick();
      await tick();
      expect(unhandled).toEqual([]);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('still fails when an independent read it needs rejects', async () => {
    state.getLegalContent.mockImplementation(async () => {
      throw new Error('terms read failed');
    });

    await expect(run()).rejects.toThrow('terms read failed');
  });
});

describe('PrivateShell offline providers (stage 7)', () => {
  interface TreeNode {
    type?: unknown;
    props?: { children?: unknown };
  }

  /** Types from the root down to the first element of `target` (the path of ancestors), or `null` if it is not in the tree. */
  function pathTo(node: unknown, target: unknown, path: unknown[] = []): unknown[] | null {
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = pathTo(child, target, path);
        if (found) return found;
      }
      return null;
    }
    if (!node || typeof node !== 'object') return null;
    const element = node as TreeNode;
    if (element.type === target) return path;

    return pathTo(element.props?.children, target, [...path, element.type]);
  }

  it('mounts ConnectivityProvider outside OfflineQueueProvider, and the header and the bootstrap inside both', async () => {
    // Earlier tests leave their failing implementations on these two fakes.
    state.getLegalContent.mockImplementation(async () => ({ version: '1' }));
    state.getTranslations.mockImplementation(async () => (key: string) => key);

    const tree = await run();
    const queuePath = pathTo(tree, OfflineQueueProviderFake);

    expect(queuePath).not.toBeNull();
    expect(queuePath).toContain(ConnectivityProviderFake);

    const bootstrapFake = (await import('@/features/offline/components/offline-bootstrap')).OfflineBootstrap;
    const bootstrapPath = pathTo(tree, bootstrapFake);

    expect(bootstrapPath).toContain(ConnectivityProviderFake);
    expect(bootstrapPath).toContain(OfflineQueueProviderFake);

    const headerFake = (await import('@/features/layout/components')).PrivateHeader;
    const headerPath = pathTo(tree, headerFake);

    expect(headerPath).toContain(ConnectivityProviderFake);
    expect(headerPath).toContain(OfflineQueueProviderFake);
    // The connectivity provider is above the queue provider (the queue reads the connection).
    expect(headerPath!.indexOf(ConnectivityProviderFake)).toBeLessThan(headerPath!.indexOf(OfflineQueueProviderFake));
  });
});

describe('PrivateShell onboarding signal (what the shell hands to OnboardingProvider)', () => {
  interface OnboardingProviderProps {
    userId: string;
    hasAnyStore: boolean;
    hasOwnStore: boolean;
    isRecentAccount: boolean;
  }

  /** First element of `target` in the tree the shell returns (it is never rendered), with its props. */
  function findProps(node: unknown, target: unknown): OnboardingProviderProps | null {
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = findProps(child, target);
        if (found) return found;
      }
      return null;
    }
    if (!node || typeof node !== 'object') return null;
    const element = node as { type?: unknown; props?: { children?: unknown } };
    if (element.type === target) return element.props as unknown as OnboardingProviderProps;
    return findProps(element.props?.children, target);
  }

  async function providerProps(): Promise<OnboardingProviderProps> {
    const props = findProps(await run(), OnboardingProviderFake);
    expect(props).not.toBeNull();
    return props as OnboardingProviderProps;
  }

  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  it('an account with an owned store: hasAnyStore and hasOwnStore are true', async () => {
    const props = await providerProps();

    expect(props.userId).toBe('user-1');
    expect(props.hasAnyStore).toBe(true);
    expect(props.hasOwnStore).toBe(true);
  });

  it('a brand-new account (no owned store, no seat): both are false', async () => {
    state.getFirstStoreId.mockImplementation(async () => null);
    state.hasEmployeeStore.mockImplementation(async () => false);

    const props = await providerProps();

    expect(props.hasAnyStore).toBe(false);
    expect(props.hasOwnStore).toBe(false);
  });

  it('an employee who owns nothing but has an active seat: hasAnyStore true, hasOwnStore false', async () => {
    state.getFirstStoreId.mockImplementation(async () => null);
    state.hasEmployeeStore.mockImplementation(async () => true);

    const props = await providerProps();

    expect(props.hasAnyStore).toBe(true);
    expect(props.hasOwnStore).toBe(false);
  });

  it('isRecentAccount follows the creation date (14 day window; no date counts as not recent)', async () => {
    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, createdAt: daysAgo(2) } as FakeUser }));
    expect((await providerProps()).isRecentAccount).toBe(true);

    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, createdAt: daysAgo(30) } as FakeUser }));
    expect((await providerProps()).isRecentAccount).toBe(false);

    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser } }));
    expect((await providerProps()).isRecentAccount).toBe(false);
  });

  it('buildOnboardingSteps gets only the copy of the three tour steps (no intro, no firstStore, no hasAnyStore)', async () => {
    await run();

    expect(state.onboardingArgs?.hasAnyStore).toBeUndefined();
    expect(Object.keys(state.onboardingArgs?.copy ?? {}).sort()).toEqual(['naviCard', 'newSaleLink', 'shortcuts']);
  });

  it('reads the seat for the same user, together with the other reads and only after the gates', async () => {
    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser, isAnonymized: true } }));
    await redirectOf(run());
    expect(state.hasEmployeeStore).not.toHaveBeenCalled();

    state.requireAuth.mockImplementation(async () => ({ dbUser: { ...baseUser } }));
    await run();
    expect(state.hasEmployeeStore).toHaveBeenCalledWith('user-1');
  });
});
