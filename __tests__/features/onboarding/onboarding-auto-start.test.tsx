/**
 * OnboardingAutoStart + OperationsOnboardingAutoStart (first-time guidance, stage 2B: G1 feature tour)
 *
 * Real guide manager, real storage flags, route driven by NavigationHarness (Next's contexts), so
 * `next-intl` and `@/i18n/navigation` are not mocked. Only `nextstepjs` is replaced by a tiny store that behaves
 * like the real one: `startNextStep` / `closeNextStep` update `isNextStepVisible` / `currentTour` in the same render.
 *
 * Covers (dashboard tour): the auto-start conditions (only /dashboard, userId, own store, recent account, no flag),
 * never navigating, waiting for "store ready" (5) and the welcome dialog (10), the cleanup that does not drop the
 * turn while the tour runs, the orphan claim, Strict Mode, replay (also in an old account), when the replay request
 * is consumed or kept, late navigation, and the stale ("hung") replay request.
 * Covers (operations tour): priority 30, start only on its turn, Strict Mode, claim withdrawn on unmount / completion.
 */

import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { StrictMode, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { createRouterSpy, NavigationHarness } from '@/__tests__/helpers/navigation-harness';
import { render } from '@/__tests__/helpers/render-with-intl';
import { ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { OPERATIONS_TOUR_NAMES } from '@/features/onboarding/constants/build-operations-onboarding-steps';
import { OnboardingReplayContext } from '@/features/onboarding/contexts/onboarding-replay-context';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_PRIORITY, TOUR_CLAIM_IDS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider, useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { clearOnboardingCompleted, markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

import type { ReactNode } from 'react';

// ---- fake NextStep: a store with the same observable behaviour as the real hook -------------------------------
interface NsState {
  isNextStepVisible: boolean;
  currentTour: string | null;
}
const CLOSED: NsState = { isNextStepVisible: false, currentTour: null };
let nsState: NsState = CLOSED;
const nsListeners = new Set<() => void>();
const setNs = (next: NsState) => {
  nsState = next;
  nsListeners.forEach((listener) => listener());
};
const startNextStep = mock((tour: string) => setNs({ isNextStepVisible: true, currentTour: tour }));
const closeNextStep = mock(() => setNs(CLOSED));
const subscribeNs = (listener: () => void) => {
  nsListeners.add(listener);
  return () => nsListeners.delete(listener);
};

mock.module('nextstepjs', () => ({
  useNextStep: () => {
    const state = useSyncExternalStore(subscribeNs, () => nsState, () => nsState);
    return { ...state, startNextStep, closeNextStep };
  },
}));

const { OnboardingAutoStart } = await import('@/features/onboarding/components/onboarding-auto-start');
const { OperationsOnboardingAutoStart } = await import('@/features/onboarding/components/operations-onboarding-auto-start');

// ---- helpers ---------------------------------------------------------------------------------------------------
const push = mock((_href: string) => {});
const replaySpy = mock((_value: boolean) => {});
let setPathname: ((next: string) => void) | null = null;
const onReady = (fn: (next: string) => void) => {
  setPathname = fn;
};

const seen: {
  active: string | null;
  claim: ((id: string, priority: number) => void) | null;
  release: ((id: string) => void) | null;
  replay: boolean;
  requestReplay: (() => void) | null;
} = { active: null, claim: null, release: null, replay: false, requestReplay: null };

function Probe() {
  const { activeId, claim, release } = useGuideManager();
  useEffect(() => {
    seen.active = activeId;
    seen.claim = claim;
    seen.release = release;
  });
  return null;
}

/** Holds the replay request like OnboardingProvider does. `frozen` = the setter is observed but changes nothing. */
function ReplayHost({ initial, frozen, children }: { initial: boolean; frozen: boolean; children: ReactNode }) {
  const [requested, setRequested] = useState(initial);
  const setter = useCallback(
    (value: boolean) => {
      replaySpy(value);
      if (!frozen) setRequested(value);
    },
    [frozen],
  );
  const value = useMemo(() => ({ replayRequested: requested, setReplayRequested: setter }), [requested, setter]);
  useEffect(() => {
    seen.replay = requested;
    seen.requestReplay = () => setRequested(true);
  });
  return <OnboardingReplayContext.Provider value={value}>{children}</OnboardingReplayContext.Provider>;
}

/** Claims a turn in the same commit as the tour's own claim (it is mounted before it, so it arrives first). */
function Holder({ id, priority }: { id: string; priority: number }) {
  const { claim } = useGuideManager();
  useEffect(() => claim(id, priority), [claim, id, priority]);
  return null;
}

interface SetupOptions {
  holder?: { id: string; priority: number };
  path?: string;
  userId?: string;
  hasOwnStore?: boolean;
  recent?: boolean;
  replay?: boolean;
  frozen?: boolean;
  strict?: boolean;
  operations?: boolean;
}

let USER = 'u-auto-0';
let counter = 0;

function setup(options: SetupOptions = {}) {
  const { path = '/dashboard', userId = USER, hasOwnStore = true, recent = true, replay = false, frozen = false, strict = false } = options;
  const tree = (
    <NavigationHarness router={createRouterSpy(push)} initialPathname={path} onReady={onReady}>
      <OnboardingUserContext.Provider value={{ userId, hasAnyStore: hasOwnStore, hasOwnStore, isRecentAccount: recent }}>
        <ReplayHost initial={replay} frozen={frozen}>
          <GuideManagerProvider>
            <Probe />
            {options.holder ? <Holder id={options.holder.id} priority={options.holder.priority} /> : null}
            {options.operations ? <OperationsOnboardingAutoStart /> : <OnboardingAutoStart />}
          </GuideManagerProvider>
        </ReplayHost>
      </OnboardingUserContext.Provider>
    </NavigationHarness>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

const goTo = (path: string) => act(() => setPathname?.(path));
const claimOther = (id: string, priority: number) => act(() => seen.claim?.(id, priority));
const releaseOther = (id: string) => act(() => seen.release?.(id));

const setWidth = (width: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
const originalWidth = window.innerWidth;

beforeEach(() => {
  counter += 1;
  USER = `u-auto-${counter}`;
  window.localStorage.clear();
  nsState = CLOSED;
  startNextStep.mockClear();
  closeNextStep.mockClear();
  push.mockClear();
  replaySpy.mockClear();
  seen.active = null;
  seen.claim = null;
  seen.release = null;
  seen.replay = false;
  seen.requestReplay = null;
  setPathname = null;
  setWidth(1280);
});
afterEach(() => {
  cleanup();
  clearOnboardingCompleted('dashboard', USER);
  clearOnboardingCompleted('operations', USER);
  window.localStorage.clear();
  setWidth(originalWidth);
});

// ---- dashboard tour ----------------------------------------------------------------------------------------------
describe('OnboardingAutoStart: automatic start', () => {
  it('starts the desktop tour on /dashboard for a recent account with an own store and no flag, without navigating', () => {
    setup();
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(startNextStep).toHaveBeenCalledWith(ONBOARDING_TOUR_NAMES.desktop);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
    expect(push).not.toHaveBeenCalled();
  });

  it('starts the mobile tour on a narrow viewport', () => {
    setWidth(400);
    setup();
    expect(startNextStep).toHaveBeenCalledWith(ONBOARDING_TOUR_NAMES.mobile);
  });

  it('does not start without an own store (account with no store, or an employee with a position only)', () => {
    setup({ hasOwnStore: false });
    expect(startNextStep).not.toHaveBeenCalled();
    expect(seen.active).toBeNull();
  });

  it('does not start in an old account', () => {
    setup({ recent: false });
    expect(startNextStep).not.toHaveBeenCalled();
    expect(seen.active).toBeNull();
  });

  it('does not start when the dashboard flag is already set', () => {
    markOnboardingCompleted('dashboard', USER);
    setup();
    expect(startNextStep).not.toHaveBeenCalled();
    expect(seen.active).toBeNull();
  });

  it('does not start with an empty userId', () => {
    setup({ userId: '' });
    expect(startNextStep).not.toHaveBeenCalled();
    expect(seen.active).toBeNull();
  });

  it('does not start on another route and does not navigate', () => {
    setup({ path: '/stores' });
    expect(startNextStep).not.toHaveBeenCalled();
    expect(seen.active).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('does not start on a sub-route such as /dashboard/x (exact match only)', () => {
    setup({ path: '/dashboard/x' });
    expect(startNextStep).not.toHaveBeenCalled();
  });

  it('starts when the user arrives at /dashboard from another route', () => {
    setup({ path: '/stores' });
    goTo('/dashboard');
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it('starts when the flag is cleared while on /dashboard (same tab)', () => {
    markOnboardingCompleted('dashboard', USER);
    setup();
    expect(startNextStep).not.toHaveBeenCalled();
    act(() => clearOnboardingCompleted('dashboard', USER));
    expect(startNextStep).toHaveBeenCalledTimes(1);
  });
});

describe('OnboardingAutoStart: waits for its turn in the guide manager', () => {
  const storeReady = { id: 'store-created', priority: GUIDE_PRIORITY.storeCreated };
  const welcome = { id: 'welcome-dialog', priority: GUIDE_PRIORITY.welcomeDialog };

  it('does not start while "store ready" (5) has the turn, and starts when it is released (no navigation)', () => {
    setup({ holder: storeReady });
    expect(seen.active).toBe('store-created');
    expect(startNextStep).not.toHaveBeenCalled();

    releaseOther('store-created');
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  it('does not start while the welcome dialog (10) has the turn, and starts when it is released', () => {
    setup({ holder: welcome });
    expect(seen.active).toBe('welcome-dialog');
    expect(startNextStep).not.toHaveBeenCalled();

    releaseOther('welcome-dialog');
    expect(startNextStep).toHaveBeenCalledTimes(1);
  });

  it('a lower-priority guide (operations, 30) claiming after the tour started does not take the turn', () => {
    setup();
    claimOther(TOUR_CLAIM_IDS.operationsTour, GUIDE_PRIORITY.operationsTour);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });

  it('cleanup of the claim does not drop the turn while the tour is running (flag set mid-tour)', () => {
    setup();
    act(() => markOnboardingCompleted('dashboard', USER));
    // The condition stopped holding, but the tour is open: the turn stays until `finish` releases it.
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
    expect(closeNextStep).not.toHaveBeenCalled();
  });

  it('orphan claim: the flag set while waiting releases the claim, and the tour never starts', () => {
    setup({ holder: welcome });
    expect(seen.active).toBe('welcome-dialog');

    act(() => markOnboardingCompleted('dashboard', USER));
    releaseOther('welcome-dialog');
    // If the tour's claim had been left behind it would take the turn now.
    expect(seen.active).toBeNull();
    expect(startNextStep).not.toHaveBeenCalled();
  });

  it('orphan claim: leaving /dashboard while waiting releases the claim', () => {
    setup({ holder: welcome });
    goTo('/stores');
    releaseOther('welcome-dialog');
    expect(seen.active).toBeNull();
    expect(startNextStep).not.toHaveBeenCalled();
  });
});

describe('OnboardingAutoStart: Strict Mode', () => {
  it('calls startNextStep once under <StrictMode>', () => {
    setup({ strict: true });
    expect(startNextStep).toHaveBeenCalledTimes(1);
  });

  it('calls startNextStep once under <StrictMode> for a replay too', () => {
    setup({ strict: true, recent: false, replay: true });
    expect(startNextStep).toHaveBeenCalledTimes(1);
  });
});

describe('OnboardingAutoStart: replay', () => {
  it('starts on /dashboard in an OLD account with the flag set (explicit action) and consumes the request', () => {
    markOnboardingCompleted('dashboard', USER);
    setup({ recent: false, replay: true });
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(replaySpy).toHaveBeenCalledWith(false);
    expect(seen.replay).toBe(false);
  });

  it('old account: the claim is not released when the request is consumed (the tour keeps the turn)', () => {
    setup({ recent: false, replay: true });
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
    expect(closeNextStep).not.toHaveBeenCalled();
  });

  it('a request made later while mounted on /dashboard starts the tour', () => {
    setup({ recent: false });
    expect(startNextStep).not.toHaveBeenCalled();
    act(() => seen.requestReplay?.());
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(seen.replay).toBe(false);
  });

  it('is kept while another guide has the turn, and consumed only when the tour starts', () => {
    setup({ recent: false, replay: true, holder: { id: 'store-created', priority: GUIDE_PRIORITY.storeCreated } });
    expect(startNextStep).not.toHaveBeenCalled();
    expect(replaySpy).not.toHaveBeenCalled();
    expect(seen.replay).toBe(true);

    releaseOther('store-created');
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(replaySpy).toHaveBeenCalledWith(false);
    expect(seen.replay).toBe(false);
  });

  it('with the tour already open the request is consumed without starting a second tour', () => {
    setup(); // auto-started
    expect(startNextStep).toHaveBeenCalledTimes(1);
    act(() => seen.requestReplay?.());
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(seen.replay).toBe(false);
  });

  it('never starts a replay without an own store when no request exists (and does not navigate)', () => {
    setup({ hasOwnStore: false });
    expect(startNextStep).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});

describe('OnboardingAutoStart: late navigation', () => {
  it('with the tour running, a route change closes it (without marking the flag) and releases the turn', () => {
    setup();
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);

    goTo('/stores');

    expect(closeNextStep).toHaveBeenCalledTimes(1);
    expect(seen.active).toBeNull();
    expect(window.localStorage.getItem(`onboarding-tour-completed-dashboard-${USER}`)).toBeNull();
  });

  it('without a tour running, a route change does not call closeNextStep', () => {
    setup({ path: '/stores' });
    goTo('/products');
    expect(closeNextStep).not.toHaveBeenCalled();
  });
});

describe('OnboardingAutoStart: stale ("hung") replay request', () => {
  it('requested on /stores, then the route becomes /products: the request is cleared', () => {
    setup({ path: '/stores', replay: true, recent: false });
    expect(replaySpy).not.toHaveBeenCalled();
    goTo('/products');
    expect(replaySpy).toHaveBeenCalledWith(false);
    expect(seen.replay).toBe(false);
  });

  it('requested on /stores, then the route becomes /dashboard: NOT cleared, claimed and started', () => {
    setup({ path: '/stores', replay: true, recent: false });
    goTo('/dashboard');
    expect(startNextStep).toHaveBeenCalledTimes(1);
    // The only `false` is the consumption on start, after the tour opened.
    expect(replaySpy).toHaveBeenCalledTimes(1);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });

  it('on /stores, going /products then /dashboard: cleared at /products, so /dashboard does not start by itself', () => {
    setup({ path: '/stores', replay: true, recent: false });
    goTo('/products');
    goTo('/dashboard');
    expect(startNextStep).not.toHaveBeenCalled();
    expect(seen.replay).toBe(false);
  });

  it('requested on /dashboard while another guide has the turn, then the route becomes /stores: cleared', () => {
    setup({ recent: false, replay: true, holder: { id: 'store-created', priority: GUIDE_PRIORITY.storeCreated } });
    expect(seen.replay).toBe(true);
    goTo('/stores');
    expect(replaySpy).toHaveBeenCalledWith(false);
    expect(seen.replay).toBe(false);
    // Back on /dashboard with the other guide gone: nothing starts by itself.
    goTo('/dashboard');
    releaseOther('store-created');
    expect(startNextStep).not.toHaveBeenCalled();
  });

  it('with the tour running, a route change does not clear the request by this effect', () => {
    // Frozen setter: the request stays true, so only the calls made on the route change can be seen.
    setup({ replay: true, frozen: true });
    expect(startNextStep).toHaveBeenCalledTimes(1);
    replaySpy.mockClear();

    goTo('/stores');

    expect(replaySpy).not.toHaveBeenCalled();
  });

  it('with replayRequested=false, a route change never calls setReplayRequested', () => {
    setup({ path: '/stores', recent: false });
    goTo('/products');
    goTo('/dashboard');
    goTo('/stores');
    expect(replaySpy).not.toHaveBeenCalled();
  });
});

// ---- operations tour ---------------------------------------------------------------------------------------------
describe('OperationsOnboardingAutoStart', () => {
  it('claims operations-tour with priority 30 and starts the desktop tour when it has the turn', () => {
    setup({ operations: true, path: '/operations' });
    expect(seen.active).toBe(TOUR_CLAIM_IDS.operationsTour);
    expect(startNextStep).toHaveBeenCalledTimes(1);
    expect(startNextStep).toHaveBeenCalledWith(OPERATIONS_TOUR_NAMES.desktop);
  });

  it('starts the mobile tour on a narrow viewport', () => {
    setWidth(400);
    setup({ operations: true, path: '/operations' });
    expect(startNextStep).toHaveBeenCalledWith(OPERATIONS_TOUR_NAMES.mobile);
  });

  it('priority 30: the dashboard tour (20) goes first, and the operations tour starts after it', () => {
    setup({ operations: true, path: '/operations', holder: { id: TOUR_CLAIM_IDS.dashboardTour, priority: GUIDE_PRIORITY.dashboardTour } });
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
    expect(startNextStep).not.toHaveBeenCalled();

    releaseOther(TOUR_CLAIM_IDS.dashboardTour);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.operationsTour);
    expect(startNextStep).toHaveBeenCalledTimes(1);
  });

  it('does not claim nor start when the operations flag is already set', () => {
    markOnboardingCompleted('operations', USER);
    setup({ operations: true, path: '/operations' });
    expect(seen.active).toBeNull();
    expect(startNextStep).not.toHaveBeenCalled();
  });

  it('calls startNextStep once under <StrictMode>', () => {
    setup({ operations: true, path: '/operations', strict: true });
    expect(startNextStep).toHaveBeenCalledTimes(1);
  });

  it('withdraws the claim when it unmounts', () => {
    function Host() {
      const [shown, setShown] = useState(true);
      useEffect(() => {
        (window as unknown as { __hide?: () => void }).__hide = () => setShown(false);
      }, []);
      return shown ? <OperationsOnboardingAutoStart /> : null;
    }
    render(
      <NavigationHarness router={createRouterSpy(push)} initialPathname="/operations" onReady={onReady}>
        <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: true, hasOwnStore: true, isRecentAccount: true }}>
          <GuideManagerProvider>
            <Probe />
            <Host />
          </GuideManagerProvider>
        </OnboardingUserContext.Provider>
      </NavigationHarness>,
    );
    expect(seen.active).toBe(TOUR_CLAIM_IDS.operationsTour);
    act(() => (window as unknown as { __hide: () => void }).__hide());
    expect(seen.active).toBeNull();
  });

  it('withdraws the claim when its completion flag is set', () => {
    setup({ operations: true, path: '/operations' });
    expect(seen.active).toBe(TOUR_CLAIM_IDS.operationsTour);
    act(() => markOnboardingCompleted('operations', USER));
    expect(seen.active).toBeNull();
  });
});
