/**
 * useOnboardingTour.startTour (first-time guidance, stages 2A and 2B)
 * - no store at all: it never asks for the tour; it clears the welcome-dialog flag (so the dialog
 *   shows again) and goes to /dashboard only when it is not already there.
 * - with a store (own or as employee): it does NOT start the tour (OnboardingAutoStart does, choosing desktop
 *   or mobile). It leaves `setReplayRequested(true)` and navigates to /dashboard only when it is on another route.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';

import { act, cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { OnboardingReplayContext } from '@/features/onboarding/contexts/onboarding-replay-context';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { useOnboardingTour } from '@/features/onboarding/hooks/use-onboarding-tour';
import { isOnboardingCompleted, markOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

const USER = 'u-tour';
const setReplayRequested = mock((_value: boolean) => {});
const push = mock((_href: string) => {});
const router = { back() {}, forward() {}, refresh() {}, push, replace() {}, prefetch() {}, bfcacheId: '' };

function setup(opts: { hasAnyStore: boolean; hasOwnStore?: boolean; pathname: string }) {
  const result = { current: { startTour: () => {} } as ReturnType<typeof useOnboardingTour> };
  function Probe() {
    result.current = useOnboardingTour();
    return null;
  }
  // render-with-intl gives the intl provider; the router is replaced by one whose push can be observed.
  render(
    <AppRouterContext.Provider value={router as never}>
      <OnboardingUserContext.Provider
        value={{ userId: USER, hasAnyStore: opts.hasAnyStore, hasOwnStore: opts.hasOwnStore ?? opts.hasAnyStore, isRecentAccount: false }}
      >
        <OnboardingReplayContext.Provider value={{ replayRequested: false, setReplayRequested }}>
          <Probe />
        </OnboardingReplayContext.Provider>
      </OnboardingUserContext.Provider>
    </AppRouterContext.Provider>,
    { pathname: opts.pathname },
  );
  return { result };
}

const setWidth = (width: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
const original = window.innerWidth;

beforeEach(() => {
  setReplayRequested.mockClear();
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
    expect(setReplayRequested).not.toHaveBeenCalled();
    expect(isOnboardingCompleted('guide-welcome-dialog', USER)).toBe(false);
  });

  it('from another route: navigates to /dashboard, does not start the tour, clears the flag', () => {
    markOnboardingCompleted('guide-welcome-dialog', USER);
    const { result } = setup({ hasAnyStore: false, pathname: '/profile' });

    act(() => result.current.startTour());

    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toContain('/dashboard');
    expect(setReplayRequested).not.toHaveBeenCalled();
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
  it('on /dashboard: no navigation, only asks for the tour, leaves the welcome flag alone', () => {
    markOnboardingCompleted('guide-welcome-dialog', USER);
    const { result } = setup({ hasAnyStore: true, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(push).not.toHaveBeenCalled();
    expect(setReplayRequested).toHaveBeenCalledTimes(1);
    expect(setReplayRequested).toHaveBeenCalledWith(true);
    expect(isOnboardingCompleted('guide-welcome-dialog', USER)).toBe(true);
  });

  it('from another route: asks for the tour and navigates to /dashboard', () => {
    const { result } = setup({ hasAnyStore: true, pathname: '/profile' });

    act(() => result.current.startTour());

    expect(setReplayRequested).toHaveBeenCalledWith(true);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0][0]).toContain('/dashboard');
  });

  it('on a narrow viewport it still only asks (the desktop / mobile choice belongs to OnboardingAutoStart)', () => {
    setWidth(400);
    const { result } = setup({ hasAnyStore: true, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(setReplayRequested).toHaveBeenCalledTimes(1);
    expect(setReplayRequested).toHaveBeenCalledWith(true);
    expect(push).not.toHaveBeenCalled();
  });

  it('an employee with a position and no own store also asks for the tour (the menu does not go mute)', () => {
    const { result } = setup({ hasAnyStore: true, hasOwnStore: false, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(setReplayRequested).toHaveBeenCalledWith(true);
  });

  it('does not touch the dashboard completion flag (the request does not depend on it)', () => {
    markOnboardingCompleted('dashboard', USER);
    const { result } = setup({ hasAnyStore: true, pathname: '/dashboard' });

    act(() => result.current.startTour());

    expect(isOnboardingCompleted('dashboard', USER)).toBe(true);
    expect(setReplayRequested).toHaveBeenCalledWith(true);
  });
});

describe('startTour outside the provider', () => {
  it('the replay context is inert: asking for the tour does not throw', () => {
    const result = { current: { startTour: () => {} } as ReturnType<typeof useOnboardingTour> };
    function Probe() {
      result.current = useOnboardingTour();
      return null;
    }
    render(
      <AppRouterContext.Provider value={router as never}>
        <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: true, hasOwnStore: true, isRecentAccount: false }}>
          <Probe />
        </OnboardingUserContext.Provider>
      </AppRouterContext.Provider>,
      { pathname: '/dashboard' },
    );
    expect(() => act(() => result.current.startTour())).not.toThrow();
  });
});
