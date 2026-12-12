/**
 * useOnboardingTour.startTour (first-time guidance, stage 2A)
 * - no store at all: it never starts the tour; it clears the welcome-dialog flag (so the dialog
 *   shows again) and goes to /dashboard only when it is not already there.
 * - with a store (own or as employee): goes to /dashboard if elsewhere and starts the tour
 *   (desktop or mobile by viewport), as before.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';

import { act, cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { isOnboardingCompleted, markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

const startNextStep = mock((_tour: string) => {});
mock.module('nextstepjs', () => ({ useNextStep: () => ({ startNextStep }) }));

const { useOnboardingTour } = await import('@/features/onboarding/hooks/use-onboarding-tour');

const USER = 'u-tour';
const push = mock((_href: string) => {});
const router = { back() {}, forward() {}, refresh() {}, push, replace() {}, prefetch() {}, bfcacheId: '' };

function setup(opts: { hasAnyStore: boolean; pathname: string }) {
  const result = { current: { startTour: () => {} } as ReturnType<typeof useOnboardingTour> };
  function Probe() {
    result.current = useOnboardingTour();
    return null;
  }
  // render-with-intl gives the intl provider; the router is replaced by one whose push can be observed.
  render(
    <AppRouterContext.Provider value={router as never}>
      <OnboardingUserContext.Provider
        value={{ userId: USER, hasAnyStore: opts.hasAnyStore, hasOwnStore: opts.hasAnyStore, isRecentAccount: false }}
      >
        <Probe />
      </OnboardingUserContext.Provider>
    </AppRouterContext.Provider>,
    { pathname: opts.pathname },
  );
  return { result };
}

const setWidth = (width: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
const original = window.innerWidth;

beforeEach(() => {
  startNextStep.mockClear();
  push.mockClear();
  window.localStorage.clear();
  setWidth(1280);
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setWidth(original);
});

describe('startTour with no store', () => {
  it('on /dashboard: does not navigate, does not start the tour, clears the welcome-dialog flag', () => {
    markOnboardingCompleted('guide-welcome-dialog', USER);
    expect(isOnboardingCompleted('guide-welcome-dialog', USER)).toBe(true);
    const { result } = setup({ hasAnyStore: false, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(push).not.toHaveBeenCalled();
    expect(startNextStep).not.toHaveBeenCalled();
    expect(isOnboardingCompleted('guide-welcome-dialog', USER)).toBe(false);
  });

  it('from another route: navigates to /dashboard, does not start the tour, clears the flag', () => {
    markOnboardingCompleted('guide-welcome-dialog', USER);
    const { result } = setup({ hasAnyStore: false, pathname: '/profile' });

    act(() => result.current.startTour());

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toContain('/dashboard');
    expect(startNextStep).not.toHaveBeenCalled();
    expect(isOnboardingCompleted('guide-welcome-dialog', USER)).toBe(false);
  });

  it('does not touch the dashboard tour flag', () => {
    markOnboardingCompleted('dashboard', USER);
    const { result } = setup({ hasAnyStore: false, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(isOnboardingCompleted('dashboard', USER)).toBe(true);
  });
});

describe('startTour with a store', () => {
  it('on /dashboard: no navigation, starts the desktop tour, leaves the welcome flag alone', () => {
    markOnboardingCompleted('guide-welcome-dialog', USER);
    const { result } = setup({ hasAnyStore: true, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(push).not.toHaveBeenCalled();
    expect(startNextStep).toHaveBeenCalledWith(ONBOARDING_TOUR_NAMES.desktop);
    expect(isOnboardingCompleted('guide-welcome-dialog', USER)).toBe(true);
  });

  it('from another route: navigates to /dashboard and starts the tour', () => {
    const { result } = setup({ hasAnyStore: true, pathname: '/profile' });

    act(() => result.current.startTour());

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toContain('/dashboard');
    expect(startNextStep).toHaveBeenCalledWith(ONBOARDING_TOUR_NAMES.desktop);
  });

  it('on a narrow viewport starts the mobile tour', () => {
    setWidth(400);
    const { result } = setup({ hasAnyStore: true, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(startNextStep).toHaveBeenCalledWith(ONBOARDING_TOUR_NAMES.mobile);
  });
});
