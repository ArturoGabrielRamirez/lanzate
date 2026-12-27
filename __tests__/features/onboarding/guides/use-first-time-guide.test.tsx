/**
 * useFirstTimeGuide (first-time guidance, stage 1)
 * eligible / not eligible, flag set, dismiss, reset, isReady (needs a user id), two instances of
 * the same guide in sync, and overlay guides that go through the manager (priority, release on
 * dismiss and on unmount).
 */

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_PRIORITY } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useFirstTimeGuide } from '@/features/onboarding/guides/hooks/use-first-time-guide';
import { GuideManagerProvider } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

import type { ReactNode } from 'react';

const USER = 'user-ftg';

function makeWrapper(userId: string = USER) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <OnboardingUserContext.Provider value={{ userId, hasAnyStore: false, hasOwnStore: false, isRecentAccount: true }}>
        <GuideManagerProvider>{children}</GuideManagerProvider>
      </OnboardingUserContext.Provider>
    );
  };
}

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('useFirstTimeGuide (inline guide)', () => {
  it('shows when ready, eligible and not seen', () => {
    const { result } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: true }), {
      wrapper: makeWrapper('u-a'),
    });
    expect(result.current.isReady).toBe(true);
    expect(result.current.shouldShow).toBe(true);
  });

  it('does not show when not eligible', () => {
    const { result } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: false }), {
      wrapper: makeWrapper('u-b'),
    });
    expect(result.current.shouldShow).toBe(false);
  });

  it('does not show when the flag is already set', () => {
    window.localStorage.setItem('onboarding-tour-completed-guide-store-created-u-c', '1');
    const { result } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: true }), {
      wrapper: makeWrapper('u-c'),
    });
    expect(result.current.shouldShow).toBe(false);
  });

  it('is not ready (and shows nothing) without a user id', () => {
    const { result } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: true }), {
      wrapper: makeWrapper(''),
    });
    expect(result.current.isReady).toBe(false);
    expect(result.current.shouldShow).toBe(false);
  });

  it('dismiss writes the flag (guide-<id>) and hides; it is the only writer', () => {
    const { result } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: true }), {
      wrapper: makeWrapper('u-d'),
    });
    expect(isOnboardingCompleted('guide-store-created', 'u-d')).toBe(false);
    act(() => result.current.dismiss());
    expect(isOnboardingCompleted('guide-store-created', 'u-d')).toBe(true);
    expect(window.localStorage.getItem('onboarding-tour-completed-guide-store-created-u-d')).toBe('1');
    expect(result.current.shouldShow).toBe(false);
  });

  it('showing alone does not write the flag', () => {
    renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: true }), { wrapper: makeWrapper('u-e') });
    expect(window.localStorage.length).toBe(0);
  });

  it('reset clears the flag and shows again', () => {
    const { result } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible: true }), {
      wrapper: makeWrapper('u-f'),
    });
    act(() => result.current.dismiss());
    expect(result.current.shouldShow).toBe(false);
    act(() => result.current.reset());
    expect(result.current.shouldShow).toBe(true);
  });

  it('two instances of the same guide stay in sync', () => {
    const { result } = renderHook(
      () => ({
        one: useFirstTimeGuide({ guideId: 'store-created', eligible: true }),
        two: useFirstTimeGuide({ guideId: 'store-created', eligible: true }),
      }),
      { wrapper: makeWrapper('u-g') },
    );
    expect(result.current.two.shouldShow).toBe(true);
    act(() => result.current.one.dismiss());
    expect(result.current.two.shouldShow).toBe(false);
    act(() => result.current.two.reset());
    expect(result.current.one.shouldShow).toBe(true);
  });

  it('flags are per guide: dismissing one does not hide another', () => {
    const { result } = renderHook(
      () => ({
        a: useFirstTimeGuide({ guideId: 'store-created', eligible: true }),
        b: useFirstTimeGuide({ guideId: 'product-created-callout', eligible: true }),
      }),
      { wrapper: makeWrapper('u-h') },
    );
    act(() => result.current.a.dismiss());
    expect(result.current.b.shouldShow).toBe(true);
  });

  it('reacts when eligibility changes', () => {
    let eligible = false;
    const { result, rerender } = renderHook(() => useFirstTimeGuide({ guideId: 'store-created', eligible }), {
      wrapper: makeWrapper('u-i'),
    });
    expect(result.current.shouldShow).toBe(false);
    eligible = true;
    rerender();
    expect(result.current.shouldShow).toBe(true);
  });
});

describe('useFirstTimeGuide (overlay, through the guide manager)', () => {
  it('shows once it gets the turn', () => {
    const { result } = renderHook(
      () => useFirstTimeGuide({ guideId: 'welcome-dialog', eligible: true, overlay: true, priority: GUIDE_PRIORITY.welcomeDialog }),
      { wrapper: makeWrapper('u-o1') },
    );
    expect(result.current.shouldShow).toBe(true);
  });

  it('does not claim the turn when not eligible', () => {
    const { result } = renderHook(
      () => ({
        a: useFirstTimeGuide({ guideId: 'welcome-dialog', eligible: false, overlay: true, priority: GUIDE_PRIORITY.welcomeDialog }),
        b: useFirstTimeGuide({ guideId: 'store-created', eligible: true, overlay: true, priority: GUIDE_PRIORITY.storeCreated }),
      }),
      { wrapper: makeWrapper('u-o2') },
    );
    expect(result.current.a.shouldShow).toBe(false);
    expect(result.current.b.shouldShow).toBe(true);
  });

  it('only the lowest priority shows; the other waits and takes over after the first is dismissed', () => {
    const { result } = renderHook(
      () => ({
        welcome: useFirstTimeGuide({ guideId: 'welcome-dialog', eligible: true, overlay: true, priority: GUIDE_PRIORITY.welcomeDialog }),
        stored: useFirstTimeGuide({ guideId: 'store-created', eligible: true, overlay: true, priority: GUIDE_PRIORITY.storeCreated }),
      }),
      { wrapper: makeWrapper('u-o3') },
    );
    expect(result.current.stored.shouldShow).toBe(true);
    expect(result.current.welcome.shouldShow).toBe(false);
    act(() => result.current.stored.dismiss());
    expect(result.current.stored.shouldShow).toBe(false);
    expect(result.current.welcome.shouldShow).toBe(true);
  });

  it('an unmounted overlay releases the turn for the other one', () => {
    let showFirst = true;
    const { result, rerender } = renderHook(
      () => {
        const first = useFirstTimeGuide({
          guideId: 'store-created',
          eligible: showFirst,
          overlay: true,
          priority: GUIDE_PRIORITY.storeCreated,
        });
        const second = useFirstTimeGuide({ guideId: 'welcome-dialog', eligible: true, overlay: true, priority: GUIDE_PRIORITY.welcomeDialog });
        return { first, second };
      },
      { wrapper: makeWrapper('u-o4') },
    );
    expect(result.current.second.shouldShow).toBe(false);
    showFirst = false;
    rerender();
    expect(result.current.second.shouldShow).toBe(true);
  });

  it('works outside the manager provider without claiming anything (never shows as overlay)', () => {
    function Wrapper({ children }: { children: ReactNode }) {
      return (
        <OnboardingUserContext.Provider value={{ userId: 'u-o5', hasAnyStore: false, hasOwnStore: false, isRecentAccount: false }}>
          {children}
        </OnboardingUserContext.Provider>
      );
    }
    const { result } = renderHook(
      () => useFirstTimeGuide({ guideId: 'welcome-dialog', eligible: true, overlay: true, priority: 10 }),
      { wrapper: Wrapper },
    );
    expect(result.current.shouldShow).toBe(false);
  });
});
