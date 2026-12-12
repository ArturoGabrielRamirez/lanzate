/**
 * GuideManagerProvider (first-time guidance, stage 1): one guide at a time.
 * Lowest priority wins (including 5 of storeCreated), ties go to the first, release passes the
 * turn on, an unmounted claim withdraws, and outside the provider the value is inert.
 */

import { act, cleanup, render as rtlRender, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';
import { useEffect } from 'react';

import { GUIDE_PRIORITY } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider, useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';

import type { ReactNode } from 'react';

afterEach(cleanup);

const wrapper = ({ children }: { children: ReactNode }) => <GuideManagerProvider>{children}</GuideManagerProvider>;

describe('GuideManagerProvider', () => {
  it('nobody has the turn at first', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    expect(result.current.activeId).toBeNull();
  });

  it('a single claim gets the turn', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => result.current.claim('welcome-dialog', GUIDE_PRIORITY.welcomeDialog));
    expect(result.current.activeId).toBe('welcome-dialog');
  });

  it('the lowest priority wins regardless of arrival order', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('operations-tour', GUIDE_PRIORITY.operationsTour);
      result.current.claim('welcome-dialog', GUIDE_PRIORITY.welcomeDialog);
      result.current.claim('dashboard-tour', GUIDE_PRIORITY.dashboardTour);
    });
    expect(result.current.activeId).toBe('welcome-dialog');
  });

  it('storeCreated (5) beats the welcome dialog (10)', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('welcome-dialog', GUIDE_PRIORITY.welcomeDialog);
      result.current.claim('store-created', GUIDE_PRIORITY.storeCreated);
    });
    expect(result.current.activeId).toBe('store-created');
  });

  it('release passes the turn to the next in priority order, then to nobody', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('dashboard-tour', GUIDE_PRIORITY.dashboardTour);
      result.current.claim('welcome-dialog', GUIDE_PRIORITY.welcomeDialog);
    });
    expect(result.current.activeId).toBe('welcome-dialog');
    act(() => result.current.release('welcome-dialog'));
    expect(result.current.activeId).toBe('dashboard-tour');
    act(() => result.current.release('dashboard-tour'));
    expect(result.current.activeId).toBeNull();
  });

  it('equal priorities: the first to claim keeps the turn', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('a', 10);
      result.current.claim('b', 10);
    });
    expect(result.current.activeId).toBe('a');
    act(() => result.current.release('a'));
    expect(result.current.activeId).toBe('b');
  });

  it('claim is idempotent per id (no duplicate, order kept)', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('a', 10);
      result.current.claim('b', 10);
      result.current.claim('a', 10);
    });
    expect(result.current.activeId).toBe('a');
    act(() => result.current.release('a'));
    // If 'a' had been duplicated it would still be active.
    expect(result.current.activeId).toBe('b');
  });

  it('claiming again with another priority updates it', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('a', 30);
      result.current.claim('b', 20);
    });
    expect(result.current.activeId).toBe('b');
    act(() => result.current.claim('a', 5));
    expect(result.current.activeId).toBe('a');
  });

  it('release of an id that never claimed is harmless', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => result.current.claim('a', 10));
    act(() => result.current.release('ghost'));
    expect(result.current.activeId).toBe('a');
  });

  it('a claim that is not granted is dropped by release', () => {
    const { result } = renderHook(() => useGuideManager(), { wrapper });
    act(() => {
      result.current.claim('a', 10);
      result.current.claim('b', 20);
    });
    act(() => result.current.release('b'));
    act(() => result.current.release('a'));
    expect(result.current.activeId).toBeNull();
  });

  it('a claimant that unmounts (releasing in its cleanup) withdraws its claim', () => {
    function Claimant({ id, priority }: { id: string; priority: number }) {
      const { claim, release } = useGuideManager();
      useEffect(() => {
        claim(id, priority);
        return () => release(id);
      }, [claim, release, id, priority]);
      return null;
    }
    const seen: { active: string | null } = { active: null };
    function Probe() {
      const { activeId } = useGuideManager();
      useEffect(() => {
        seen.active = activeId;
      });
      return null;
    }
    function Tree({ showFirst }: { showFirst: boolean }) {
      return (
        <GuideManagerProvider>
          <Probe />
          {showFirst ? <Claimant id="first" priority={5} /> : null}
          <Claimant id="second" priority={10} />
        </GuideManagerProvider>
      );
    }
    const view = rtlRender(<Tree showFirst />);
    expect(seen.active).toBe('first');
    view.rerender(<Tree showFirst={false} />);
    expect(seen.active).toBe('second');
  });

  it('outside the provider the value is inert: no active guide, claim/release do not throw', () => {
    const { result } = renderHook(() => useGuideManager());
    expect(result.current.activeId).toBeNull();
    expect(() => {
      result.current.claim('a', 1);
      result.current.release('a');
    }).not.toThrow();
    expect(result.current.activeId).toBeNull();
  });
});
