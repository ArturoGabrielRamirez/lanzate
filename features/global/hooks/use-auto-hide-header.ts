'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import {
  AUTO_HIDE_HEADER_DELAY_MS,
  AUTO_HIDE_HEADER_SCROLL_DELTA_PX,
  AUTO_HIDE_HEADER_TOP_OFFSET_PX,
} from '@/features/global/constants/auto-hide-header.constants';
import type { AutoHideHeaderState } from '@/features/global/types/auto-hide-header.types';

/**
 * Tracks the window's scroll direction to say whether a sticky header should be on screen.
 * Knows nothing about what the header is: the private header, the public profile header, etc.
 * feed the result to AutoHideHeader.
 *
 * Behavior:
 * - Scrolling down hides the header immediately.
 * - Scrolling up shows it and arms a timer that hides it again after
 *   AUTO_HIDE_HEADER_DELAY_MS of no further upward scroll. The timer resets on every
 *   upward tick so it never fires mid-scroll.
 * - Near the top of the page (within AUTO_HIDE_HEADER_TOP_OFFSET_PX) it is always visible.
 * - If the page mounts already scrolled past that offset (e.g. browser scroll restoration
 *   on back/forward navigation), it starts hidden instead of flashing visible first.
 */
export function useAutoHideHeader(): AutoHideHeaderState {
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
    }, AUTO_HIDE_HEADER_DELAY_MS);
  }, [clearHideTimer]);

  useLayoutEffect(() => {
    const initialScrollY = window.scrollY;
    lastScrollY.current = initialScrollY;

    if (initialScrollY > AUTO_HIDE_HEADER_TOP_OFFSET_PX) {
      setIsVisible(false);
    }

    const computeVisibility = () => {
      const currentScrollY = window.scrollY;

      if (currentScrollY <= AUTO_HIDE_HEADER_TOP_OFFSET_PX) {
        clearHideTimer();
        setIsVisible(true);
        lastScrollY.current = currentScrollY;
        return;
      }

      const delta = currentScrollY - lastScrollY.current;

      if (delta > AUTO_HIDE_HEADER_SCROLL_DELTA_PX) {
        clearHideTimer();
        setIsVisible(false);
        lastScrollY.current = currentScrollY;
      } else if (delta < -AUTO_HIDE_HEADER_SCROLL_DELTA_PX) {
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
    [clearHideTimer],
  );

  return { isVisible, setVisible };
}
