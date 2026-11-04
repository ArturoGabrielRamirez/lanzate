"use client";

import { useEffect, type RefObject } from "react";

import { SCROLL_ON_ARRIVAL_SETTLE_MS } from "@/features/global/constants/scroll-on-arrival.constants";

/**
 * useScrollIntoViewOnArrival
 *
 * When a link brings the person to a page already pointing at one of its sections (a URL with
 * `?tab=...`), the page opens at the top and the section is far below. This scrolls the element
 * into view once the page mounts, and again each time the page changes height for a moment
 * afterwards: the parts above it stream in behind skeletons of another height, which would
 * otherwise leave the section off the screen again.
 *
 * It stops as soon as the person scrolls, touches or presses a key (it never fights them), or
 * after `SCROLL_ON_ARRIVAL_SETTLE_MS`. `shouldScroll` is asked once, on mount, in the browser (the
 * URL is not known to the server render); when it says no, nothing happens.
 */
export function useScrollIntoViewOnArrival(ref: RefObject<HTMLElement | null>, shouldScroll: () => boolean) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !shouldScroll()) return;

    const scroll = () => element.scrollIntoView({ block: "start" });
    scroll();

    const observer = new ResizeObserver(scroll);
    observer.observe(document.body);

    const interactions = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      interactions.forEach((name) => window.removeEventListener(name, stop));
    };
    const timer = window.setTimeout(stop, SCROLL_ON_ARRIVAL_SETTLE_MS);
    interactions.forEach((name) => window.addEventListener(name, stop, { passive: true }));

    return stop;
    // Only on arrival, not each time the page re-renders
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
