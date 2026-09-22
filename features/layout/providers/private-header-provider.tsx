'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import {
  PRIVATE_HEADER_AUTO_HIDE_DELAY_MS,
  PRIVATE_HEADER_SCROLL_DELTA_PX,
  PRIVATE_HEADER_TOP_OFFSET_PX,
} from '@/features/layout/constants/layout.constants';
import { PrivateHeaderContext } from '@/features/layout/contexts/private-header-context';
import type {
  PrivateHeaderContextValue,
  PrivateHeaderProviderProps,
} from '@/features/layout/types/private-header.types';

/**
 * PrivateHeaderProvider
 *
 * Tracks scroll direction to drive the private header's show/hide
 * animation, and exposes the resulting visibility as context so other
 * parts of the private app can react to it.
 *
 * Behavior:
 * - Scrolling down hides the header immediately.
 * - Scrolling up shows the header and arms a timer that hides it again
 *   after PRIVATE_HEADER_AUTO_HIDE_DELAY_MS of no further upward scroll.
 *   The timer resets on every upward tick so it never fires mid-scroll.
 * - Near the top of the page (within PRIVATE_HEADER_TOP_OFFSET_PX) the
 *   header is always forced visible.
 * - If the page mounts already scrolled past PRIVATE_HEADER_TOP_OFFSET_PX
 *   (e.g. browser scroll restoration on back/forward navigation), the
 *   header starts hidden instead of flashing visible first.
 */
export function PrivateHeaderProvider({ children }: PrivateHeaderProviderProps) {
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);
  const rafId = useRef<number | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const armHideTimer = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      setIsVisible(false);
    }, PRIVATE_HEADER_AUTO_HIDE_DELAY_MS);
  }, [clearHideTimer]);

  useLayoutEffect(() => {
    const initialScrollY = window.scrollY;
    lastScrollY.current = initialScrollY;

    if (initialScrollY > PRIVATE_HEADER_TOP_OFFSET_PX) {
      setIsVisible(false);
    }

    const computeVisibility = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY <= PRIVATE_HEADER_TOP_OFFSET_PX) {
        clearHideTimer();
        setIsVisible(true);
        lastScrollY.current = currentScrollY;
        return;
      }

      const delta = currentScrollY - lastScrollY.current;

      if (delta > PRIVATE_HEADER_SCROLL_DELTA_PX) {
        clearHideTimer();
        setIsVisible(false);
        lastScrollY.current = currentScrollY;
      } else if (delta < -PRIVATE_HEADER_SCROLL_DELTA_PX) {
        setIsVisible(true);
        armHideTimer();
        lastScrollY.current = currentScrollY;
      }
    };

    const onScroll = () => {
      if (rafId.current !== null) return;

      rafId.current = window.requestAnimationFrame(() => {
        rafId.current = null;
        computeVisibility();
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId.current !== null) {
        window.cancelAnimationFrame(rafId.current);
      }
      clearHideTimer();
    };
  }, [armHideTimer, clearHideTimer]);

  const setVisible = useCallback(
    (visible: boolean) => {
      clearHideTimer();
      setIsVisible(visible);
    },
    [clearHideTimer]
  );

  const value: PrivateHeaderContextValue = useMemo(
    () => ({ isVisible, setVisible }),
    [isVisible, setVisible]
  );

  return <PrivateHeaderContext.Provider value={value}>{children}</PrivateHeaderContext.Provider>;
}
