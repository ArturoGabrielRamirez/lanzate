/**
 * StoreCreatedGuideProvider (first-time guidance, stage 3: G2 "your store is ready")
 *
 * Real guide manager, real intl, real dialog. Router and pathname come from NavigationHarness (Next's
 * contexts), so `@/i18n/navigation` and `next-intl` are not mocked.
 *
 * Covers: reserve claims the turn with priority 5 and a tour cannot start on top; cancel releases;
 * show opens the screen (name, address, buttons); Esc / X / click outside mark + release at once;
 * "Administrar mi tienda" marks, closes, pushes and releases only when the pathname changes (from
 * /dashboard and from /stores); the 10 s timer always releases and is cancelled on release and on
 * unmount; the screen never redirects by itself; outside the provider the functions are inert.
 */

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, jest, mock } from 'bun:test';
import { useEffect } from 'react';

import { createRouterSpy, NavigationHarness } from '@/__tests__/helpers/navigation-harness';
import { render } from '@/__tests__/helpers/render-with-intl';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import {
  GUIDE_IDS,
  GUIDE_PRIORITY,
  STORE_CREATED_RELEASE_TIMEOUT_MS,
  TOUR_CLAIM_IDS,
  guideStorageId,
} from '@/features/onboarding/guides/constants/guide-ids.constants';
import { GuideManagerProvider, useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import {
  StoreCreatedGuideProvider,
  useStoreCreatedGuide,
} from '@/features/onboarding/guides/providers/store-created-guide-provider';
import type { StoreCreatedGuideContextValue } from '@/features/onboarding/guides/types/guides.types';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import messages from '@/messages/es.json';


const USER = 'user-store-created';
const FLAG = guideStorageId(GUIDE_IDS.storeCreated);
const text = messages.onboarding.guides.storeCreated;

const seen: { active: string | null; guide: StoreCreatedGuideContextValue | null; claim: ((id: string, p: number) => void) | null } = {
  active: null,
  guide: null,
  claim: null,
};

function Probe() {
  const { activeId, claim } = useGuideManager();
  const guide = useStoreCreatedGuide();
  useEffect(() => {
    seen.active = activeId;
    seen.guide = guide;
    seen.claim = claim;
  });
  return null;
}

const push = mock((_href: string) => {});
let setPathname: ((next: string) => void) | null = null;
const onReady = (fn: (next: string) => void) => {
  setPathname = fn;
};

function setup(pathname = '/dashboard') {
  return render(
    <NavigationHarness router={createRouterSpy(push)} initialPathname={pathname} onReady={onReady}>
      <OnboardingUserContext.Provider value={{ userId: USER, hasAnyStore: false, hasOwnStore: false, isRecentAccount: true }}>
        <GuideManagerProvider>
          <StoreCreatedGuideProvider>
            <Probe />
          </StoreCreatedGuideProvider>
        </GuideManagerProvider>
      </OnboardingUserContext.Provider>
    </NavigationHarness>,
  );
}

const info = { name: 'Café Sol', subdomain: 'cafe-sol' };
const show = () => act(() => seen.guide?.showStoreCreated(info));
const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
const navigate = (to: string) => act(() => setPathname?.(to));

beforeEach(() => {
  clearOnboardingCompleted(FLAG, USER);
  push.mockClear();
  seen.active = null;
  seen.guide = null;
  seen.claim = null;
});
afterEach(() => {
  cleanup();
  jest.useRealTimers();
});

describe('reserve / cancel', () => {
  it('reserveStoreCreated claims the turn before anything is shown (priority 5)', () => {
    setup();
    expect(GUIDE_PRIORITY.storeCreated).toBe(5);
    act(() => seen.guide?.reserveStoreCreated());
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a dashboard tour that becomes eligible later does not get the turn while it is reserved', () => {
    setup();
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.claim?.(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour));
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
  });

  it('the tour wins the turn only after the reservation is released', () => {
    setup();
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.claim?.(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour));
    act(() => seen.guide?.cancelStoreCreated());
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });

  it('cancelStoreCreated gives the turn back and marks nothing', () => {
    setup();
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.guide?.cancelStoreCreated());
    expect(seen.active).toBeNull();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });
});

describe('the screen', () => {
  it('showStoreCreated opens it with the store name, address and its three buttons', () => {
    setup();
    act(() => seen.guide?.reserveStoreCreated());
    show();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(text.title.replace('{name}', 'Café Sol'))).toBeTruthy();
    expect(screen.getByText(text.created.replace('{name}', 'Café Sol'))).toBeTruthy();
    expect(screen.getByText(text.online.replace('{url}', 'cafe-sol.lanzate.app'))).toBeTruthy();
    const view = screen.getByRole('link', { name: text.view }) as HTMLAnchorElement;
    expect(view.getAttribute('href')).toBe('https://cafe-sol.lanzate.app');
    expect(view.getAttribute('target')).toBe('_blank');
    expect(screen.getByRole('button', { name: text.copy })).toBeTruthy();
    expect(screen.getByRole('button', { name: text.go })).toBeTruthy();
  });

  it('the copy button sits in the item-suffix of the address Item, next to the address', () => {
    setup();
    show();
    const copy = screen.getByRole('button', { name: text.copy });
    const suffix = copy.closest('[data-slot="item-suffix"]');
    expect(suffix).toBeTruthy();
    // The suffix belongs to the same row as the address text.
    const row = (suffix as HTMLElement).parentElement as HTMLElement;
    expect(row.textContent).toContain('cafe-sol.lanzate.app');
    expect(row.textContent).toContain(text.onlineTitle);
    // ...and not to the footer.
    expect(copy.closest('[data-slot="dialog-footer"]')).toBeNull();
  });

  it('"Ver tienda online" is a link in the footer start slot: store URL, new tab, noopener noreferrer', () => {
    setup();
    show();
    const view = screen.getByRole('link', { name: text.view }) as HTMLAnchorElement;
    const start = view.closest('[data-slot="dialog-footer-start"]');
    expect(start).toBeTruthy();
    expect(start?.closest('[data-slot="dialog-footer"]')).toBeTruthy();
    expect(view.getAttribute('href')).toBe('https://cafe-sol.lanzate.app');
    expect(view.getAttribute('target')).toBe('_blank');
    const rel = (view.getAttribute('rel') ?? '').split(/\s+/);
    expect(rel).toContain('noopener');
    expect(rel).toContain('noreferrer');
    // The copy button is not in the start slot.
    expect(start?.contains(screen.getByRole('button', { name: text.copy }))).toBe(false);
  });

  it('"Administrar mi tienda" is the primary button in the footer actions, not in the start slot', () => {
    setup();
    show();
    const go = screen.getByRole('button', { name: text.go });
    expect(go.closest('[data-slot="dialog-footer-actions"]')).toBeTruthy();
    expect(go.closest('[data-slot="dialog-footer"]')).toBeTruthy();
    expect(go.closest('[data-slot="dialog-footer-start"]')).toBeNull();
  });

  it('there is no loose row of actions: every button/link is in the Item suffix, the footer or the close X', () => {
    setup();
    show();
    const dialog = screen.getByRole('dialog');
    const actions = [...dialog.querySelectorAll('button, a[href]')].filter(
      (el) => el.getAttribute('data-slot') !== 'dialog-close' && !el.closest('[data-slot="dialog-close"]'),
    );
    expect(actions.length).toBe(3);
    for (const el of actions) {
      const placed = el.closest('[data-slot="item-suffix"]') ?? el.closest('[data-slot="dialog-footer"]');
      expect(placed).toBeTruthy();
    }
    // Exactly one footer, and only the copy button lives outside it.
    expect(dialog.querySelectorAll('[data-slot="dialog-footer"]').length).toBe(1);
    const outsideFooter = actions.filter((el) => !el.closest('[data-slot="dialog-footer"]'));
    expect(outsideFooter.length).toBe(1);
    expect(outsideFooter[0]?.getAttribute('aria-label')).toBe(text.copy);
  });

  it('showStoreCreated claims the turn by itself if nobody reserved it', () => {
    setup();
    show();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
  });

  it('does not navigate or release by itself, even after a long time', () => {
    jest.useFakeTimers();
    setup();
    act(() => seen.guide?.reserveStoreCreated());
    show();
    act(() => {
      jest.advanceTimersByTime(STORE_CREATED_RELEASE_TIMEOUT_MS * 3);
    });
    expect(push).not.toHaveBeenCalled();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('Esc marks the flag, closes and releases the turn right away', async () => {
    setup();
    show();
    await settle();
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    });
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
    expect(seen.active).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('initial focus lands on "Administrar mi tienda" (not on "Copiar enlace") and a single Esc closes it', async () => {
    setup();
    show();
    await settle();
    const go = screen.getByRole('button', { name: text.go });
    expect(document.activeElement).toBe(go);
    expect(document.activeElement).not.toBe(screen.getByRole('button', { name: text.copy }));
    await act(async () => {
      fireEvent.keyDown(document.activeElement as Element, { key: 'Escape', code: 'Escape' });
    });
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
    expect(seen.active).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('the X marks the flag, closes and releases the turn right away', () => {
    setup();
    show();
    const close = screen
      .getAllByRole('button')
      .find((b) => /cerrar|close/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`));
    expect(close).toBeTruthy();
    fireEvent.click(close as HTMLElement);
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
    expect(seen.active).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  it('a click outside marks the flag and releases the turn right away', async () => {
    setup();
    show();
    // Radix registers its outside-pointer listener on the next tick.
    await settle();
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    await act(async () => {
      outside.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' }) as unknown as Event);
    });
    outside.remove();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
    expect(seen.active).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });
});

describe('"Administrar mi tienda" (releaseOnNavigation)', () => {
  function go() {
    fireEvent.click(screen.getByRole('button', { name: text.go }));
  }

  it('marks the flag, pushes to the new store and keeps the turn until the route changes', () => {
    setup('/dashboard');
    act(() => seen.guide?.reserveStoreCreated());
    show();
    go();
    expect(isOnboardingCompleted(FLAG, USER)).toBe(true);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/es/stores/cafe-sol');
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);

    navigate('/stores/cafe-sol');
    expect(seen.active).toBeNull();
  });

  it('a tour waiting behind it does not start before the route changes (requested from /dashboard)', () => {
    setup('/dashboard');
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.claim?.(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour));
    show();
    go();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    navigate('/stores/cafe-sol');
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });

  it('works when requested from /stores: waits for the change away from /stores', () => {
    setup('/stores');
    show();
    go();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    navigate('/stores/cafe-sol');
    expect(seen.active).toBeNull();
  });

  it('a pathname that changed BEFORE the request does not release it (the route of the moment counts)', () => {
    setup('/dashboard');
    show();
    navigate('/stores');
    go();
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    navigate('/stores/cafe-sol');
    expect(seen.active).toBeNull();
  });

  it('the 10 s timer releases when the route never changes', () => {
    jest.useFakeTimers();
    setup('/dashboard');
    show();
    go();
    act(() => {
      jest.advanceTimersByTime(STORE_CREATED_RELEASE_TIMEOUT_MS - 1);
    });
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(seen.active).toBeNull();
  });

  it('releasing by navigation cancels the timer (a later claim of the same id is not released by it)', () => {
    jest.useFakeTimers();
    setup('/dashboard');
    show();
    go();
    navigate('/stores/cafe-sol');
    expect(seen.active).toBeNull();
    act(() => seen.guide?.reserveStoreCreated());
    act(() => {
      jest.advanceTimersByTime(STORE_CREATED_RELEASE_TIMEOUT_MS * 2);
    });
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
  });

  it('cancelStoreCreated cancels a pending timer', () => {
    jest.useFakeTimers();
    setup('/dashboard');
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.guide?.releaseOnNavigation());
    act(() => seen.guide?.cancelStoreCreated());
    act(() => seen.guide?.reserveStoreCreated());
    act(() => {
      jest.advanceTimersByTime(STORE_CREATED_RELEASE_TIMEOUT_MS * 2);
    });
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
  });

  it('the timer is cancelled when the provider unmounts', () => {
    jest.useFakeTimers();
    const view = setup('/dashboard');
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.guide?.releaseOnNavigation());
    expect(jest.getTimerCount()).toBeGreaterThan(0);
    view.unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('releaseOnNavigation called by the form (short path) follows the same rules', () => {
    setup('/dashboard');
    act(() => seen.guide?.reserveStoreCreated());
    act(() => seen.guide?.releaseOnNavigation());
    expect(seen.active).toBe(GUIDE_IDS.storeCreated);
    navigate('/stores/cafe-sol');
    expect(seen.active).toBeNull();
  });
});

describe('outside the provider', () => {
  it('the four functions do nothing and do not throw', () => {
    const received = mock((_guide: StoreCreatedGuideContextValue) => {});
    function Loose() {
      const guide = useStoreCreatedGuide();
      useEffect(() => {
        received(guide);
      });
      return null;
    }
    render(<Loose />);
    const guide = received.mock.calls[0]?.[0];
    expect(guide).toBeTruthy();
    expect(() => {
      guide?.reserveStoreCreated();
      guide?.cancelStoreCreated();
      guide?.showStoreCreated(info);
      guide?.releaseOnNavigation();
    }).not.toThrow();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
