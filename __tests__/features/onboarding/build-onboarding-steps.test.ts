/**
 * buildOnboardingSteps (first-time guidance, stage 2A)
 * The dashboard tour is only about features: no intro step, no "create your first store" step,
 * and the first step (Navi) retries its selector because the dashboard body may not be painted yet.
 */

import { describe, expect, it } from 'bun:test';

import { buildOnboardingSteps, ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';

const copy = {
  naviCard: { title: 'navi-t', content: 'navi-c' },
  newSaleLink: { title: 'sale-t', content: 'sale-c' },
  shortcuts: { title: 'short-t', content: 'short-c' },
};

const tours = buildOnboardingSteps({ copy });
const desktop = tours.find((t) => t.tour === ONBOARDING_TOUR_NAMES.desktop)!;
const mobile = tours.find((t) => t.tour === ONBOARDING_TOUR_NAMES.mobile)!;

describe('buildOnboardingSteps', () => {
  it('returns the desktop and the mobile tour', () => {
    expect(tours).toHaveLength(2);
    expect(desktop).toBeTruthy();
    expect(mobile).toBeTruthy();
  });

  it('desktop: Navi, new sale, shortcuts, in that order', () => {
    expect(desktop.steps.map((s) => s.selector)).toEqual([
      `#${ONBOARDING_IDS.naviCardDesktop}`,
      `#${ONBOARDING_IDS.newSaleDesktopLink}`,
      `#${ONBOARDING_IDS.shortcutsToggle}`,
    ]);
    expect(desktop.steps.map((s) => s.title)).toEqual(['navi-t', 'sale-t', 'short-t']);
  });

  it('mobile: Navi, new sale', () => {
    expect(mobile.steps.map((s) => s.selector)).toEqual([
      `#${ONBOARDING_IDS.naviBottomNav}`,
      `#${ONBOARDING_IDS.newSaleBottomNav}`,
    ]);
  });

  it('has no intro step and no "create your first store" step', () => {
    for (const tour of tours) {
      const selectors = tour.steps.map((s) => s.selector);
      expect(selectors).not.toContain(`#${ONBOARDING_IDS.introAnchor}`);
      expect(selectors).not.toContain(`#${ONBOARDING_IDS.firstStoreButton}`);
      expect(tour.steps.some((s) => s.icon === '👋' || s.icon === '🏬')).toBe(false);
    }
  });

  it('the first step of each tour retries its selector (5 attempts, 250 ms)', () => {
    for (const tour of tours) {
      expect(tour.steps[0].selectorRetryAttempts).toBe(5);
      expect(tour.steps[0].selectorRetryDelay).toBe(250);
    }
  });

  it('the output does not depend on any store argument (same shape with or without extra args)', () => {
    const again = buildOnboardingSteps({ copy, hasAnyStore: true } as unknown as Parameters<typeof buildOnboardingSteps>[0]);
    expect(again).toEqual(tours);
  });
});
