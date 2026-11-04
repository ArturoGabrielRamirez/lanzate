"use client";

import { useEffect, type RefObject } from "react";

import { SCROLL_ON_ARRIVAL_MAX_MS, SCROLL_ON_ARRIVAL_QUIET_MS } from "@/features/global/constants/scroll-on-arrival.constants";

/**
 * useScrollIntoViewOnArrival
 *
 * When a link brings the person to a page already pointing at one of its sections (a URL with
 * `?tab=...`), the page opens at the top and the section is far below. This scrolls the element
 * into view once the page mounts, and again each time the page changes height until it settles
 * (`SCROLL_ON_ARRIVAL_QUIET_MS` without a change): the parts of the page stream in behind skeletons
 * of another height, and in development they can take seconds, which would otherwise leave the
 * section off the screen again. The scroll is instant, a smooth one is cut short by the next change.
 *
 * It stops as soon as the person scrolls, touches or presses a key (it never fights them), or
 * after `SCROLL_ON_ARRIVAL_MAX_MS` at the most. `shouldScroll` is asked once, on mount, in the browser (the
 * URL is not known to the server render); when it says no, nothing happens.
 */
export function useScrollIntoViewOnArrival(ref: RefObject<HTMLElement | null>, shouldScroll: () => boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !shouldScroll()) return;

    const scroll = () => element.scrollIntoView({ block: "start", behavior: "instant" });
    scroll();

    const observer = new ResizeObserver(() => {
      scroll();
      settle();
    });
    observer.observe(document.body);

    const interactions = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(quietTimer);
      window.clearTimeout(maxTimer);
      interactions.forEach((name) => window.removeEventListener(name, stop));
    };
    // Each change of height pushes back the moment it is taken as settled
    let quietTimer = window.setTimeout(stop, SCROLL_ON_ARRIVAL_QUIET_MS);
    const settle = () => {
      window.clearTimeout(quietTimer);
      quietTimer = window.setTimeout(stop, SCROLL_ON_ARRIVAL_QUIET_MS);
    };
    const maxTimer = window.setTimeout(stop, SCROLL_ON_ARRIVAL_MAX_MS);
    interactions.forEach((name) => window.addEventListener(name, stop, { passive: true }));

    return stop;
    // Only on arrival, not each time the page re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
