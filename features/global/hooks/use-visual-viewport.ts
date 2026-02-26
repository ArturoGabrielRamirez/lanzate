"use client";

import { useEffect } from "react";

const CSS_VAR = "--visual-viewport-height";

/**
 * Tracks window.visualViewport.height and writes it as a CSS custom property
 * on document.documentElement. This lets elements use the real available height
 * that accounts for the virtual keyboard on iOS/Android.
 *
 * Usage in CSS/Tailwind:
 *   style={{ maxHeight: "calc(var(--visual-viewport-height, 90dvh) * 0.9)" }}
 */
export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const update = () => {
      document.documentElement.style.setProperty(CSS_VAR, `${vv.height}px`);
    };

    update();
    vv.addEventListener("resize", update);

    return () => {
      vv.removeEventListener("resize", update);
    };
  }, []);
}
