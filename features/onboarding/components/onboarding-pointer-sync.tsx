'use client';

import { useNextStep } from 'nextstepjs';
import { useEffect } from 'react';

/** How long to keep re-measuring after the last scroll: covers the sticky header's slide animation. */
const SETTLE_MS = 800;

/**
 * NextStep measures the spotlight once per step and only re-measures on window
 * resize. The private area has sticky bars (the header, which also slides away
 * on scroll, and the store tabs), so any scroll — the tour's own scrollIntoView
 * or the person's — moves the target while the spotlight stays where it was.
 * NextStep already re-measures on `resize`, so while a tour is open this fires
 * one on every scroll and, after it, on each frame until the header settles.
 */
export function OnboardingPointerSync() {
  const { isNextStepVisible, currentStep } = useNextStep();

  useEffect(() => {
    if (!isNextStepVisible) return;

    let frame = 0;
    let settleUntil = 0;
    const remeasure = () => window.dispatchEvent(new Event('resize'));
    const tick = () => {
      remeasure();
      frame = performance.now() < settleUntil ? requestAnimationFrame(tick) : 0;
    };
    const onScroll = () => {
      settleUntil = performance.now() + SETTLE_MS;
      if (!frame) frame = requestAnimationFrame(tick);
    };

    // A step change can start a smooth scroll too; cover it from the first frame.
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      cancelAnimationFrame(frame);
    };
  }, [isNextStepVisible, currentStep]);

  return null;
}
