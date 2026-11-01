'use client';

import { useMotionValue } from 'framer-motion';
import { useEffect } from 'react';

import { canCompactOnScroll } from '@/features/global/utils/can-compact-on-scroll';

import type { MotionValue } from 'framer-motion';
import type { RefObject } from 'react';

interface UseCompactScrollGuardOptions {
  /** The banner: its height tells how much it has shrunk. */
  ref: RefObject<HTMLElement | null>;
  threshold: number;
  /** Off: nothing is measured and compacting stays allowed. */
  active: boolean;
}

/**
 * useCompactScrollGuard — 1 while the page can scroll far enough for the banner to compact, 0
 * when it cannot (the banner then stays full size). Without it, a page only a few pixels taller
 * than the window made the banner flicker: compacting shortened the page, the scroll fell back
 * under the threshold, the banner grew, and so on.
 */
export function useCompactScrollGuard({ ref, threshold, active }: UseCompactScrollGuardOptions): MotionValue<number> {
  const allowed = useMotionValue(1);

  useEffect(() => {
    const element = ref.current;
    if (!active || !element) return;

    // Height of the banner at the top of the page, the one it shrinks from
    let fullHeight = element.offsetHeight;

    const measure = () => {
      const height = element.offsetHeight;
      if (window.scrollY < 1) fullHeight = height;

      const canCompact = canCompactOnScroll({
        documentHeight: document.documentElement.scrollHeight,
        viewportHeight: window.innerHeight,
        shrunkBy: Math.max(0, fullHeight - height),
        threshold,
      });
      allowed.set(canCompact ? 1 : 0);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(document.body);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [ref, active, threshold, allowed]);

  return allowed;
}
