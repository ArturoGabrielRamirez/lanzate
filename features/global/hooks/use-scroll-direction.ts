"use client";

import { useEffect, useRef, useState } from "react";

import { SCROLL_THRESHOLD } from "@/features/global/constants/bottom-nav.constants";
import type { ScrollDirection } from "@/features/global/types/bottom-nav.types";

/**
 * `isPaused` (optional) is read on every scroll frame; while it returns true the scroll
 * position is followed but no direction change is reported, so scrolling the browser did
 * by itself (for example a clamp after the page got shorter) isn't mistaken for the user.
 */
export function useScrollDirection(isPaused?: () => boolean): ScrollDirection {
  const [direction, setDirection] = useState<ScrollDirection>("idle");
  const lastScrollY = useRef(0);
  const ticking = useRef(false);
  const isPausedRef = useRef(isPaused);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    lastScrollY.current = window.scrollY;

    const handleScroll = () => {
      if (ticking.current) return;

      ticking.current = true;
      requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const diff = currentScrollY - lastScrollY.current;

        if (isPausedRef.current?.()) {
          lastScrollY.current = currentScrollY;
        } else if (Math.abs(diff) >= SCROLL_THRESHOLD) {
          setDirection(diff > 0 ? "down" : "up");
          lastScrollY.current = currentScrollY;
        }

        ticking.current = false;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return direction;
}
