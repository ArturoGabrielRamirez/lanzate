
import { DASHBOARD_STORES_ROUTE } from '@/features/dashboard/constants';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import type { OnboardingCopy, OnboardingSteps } from '@/features/onboarding/types/onboarding.types';

import type { Tour } from 'nextstepjs';

export const ONBOARDING_TOUR_NAMES = {
  desktop: 'dashboard-onboarding-desktop',
  mobile: 'dashboard-onboarding-mobile',
} as const;

interface BuildOnboardingStepsArgs {
  copy: OnboardingCopy;
  hasAnyStore: boolean;
}

/**
 * Builds both the desktop and mobile step sets from the same translated
 * copy. The "create your first store" step is omitted entirely (not just
 * hidden) when the account already has a store — e.g. a manual "replay
 * tour" for an existing user — because its target never mounts on /stores
 * in that case, and NextStep has no auto-skip for a selector that never
 * appears.
 *
 * The intro step always anchors on the header brand logo (present on every
 * private route) and always navigates to /stores, so the tour works the
 * same whether it auto-starts on /dashboard or is replayed from any other
 * private page. Every step after that lives on /stores or the shared
 * header/bottom-nav rendered there, so no further route hops are needed.
 */
export function buildOnboardingSteps({ copy, hasAnyStore }: BuildOnboardingStepsArgs): OnboardingSteps {
  const introStep: Tour['steps'][number] = {
    icon: '👋',
    title: copy.intro.title,
    content: copy.intro.content,
    selector: `#${ONBOARDING_IDS.introAnchor}`,
    side: 'bottom',
    nextRoute: DASHBOARD_STORES_ROUTE,
  };

  const firstStoreStep: Tour['steps'][number] = {
    icon: '🏬',
    title: copy.firstStore.title,
    content: copy.firstStore.content,
    selector: `#${ONBOARDING_IDS.firstStoreButton}`,
    side: 'bottom',
    selectorRetryAttempts: 5,
    selectorRetryDelay: 250,
  };

  const naviCardStep = (selector: string, side: Tour['steps'][number]['side']): Tour['steps'][number] => ({
    icon: '✨',
    title: copy.naviCard.title,
    content: copy.naviCard.content,
    selector,
    side,
  });

  const newSaleLinkStep = (selector: string, side: Tour['steps'][number]['side']): Tour['steps'][number] => ({
    icon: '🧾',
    title: copy.newSaleLink.title,
    content: copy.newSaleLink.content,
    selector,
    side,
  });

  const shortcutsStep: Tour['steps'][number] = {
    icon: '⌨️',
    title: copy.shortcuts.title,
    content: copy.shortcuts.content,
    selector: `#${ONBOARDING_IDS.shortcutsToggle}`,
    side: 'bottom',
  };

  const desktopSteps: Tour['steps'] = [
    introStep,
    ...(hasAnyStore ? [] : [firstStoreStep]),
    naviCardStep(`#${ONBOARDING_IDS.naviCardDesktop}`, 'left'),
    newSaleLinkStep(`#${ONBOARDING_IDS.newSaleDesktopLink}`, 'bottom'),
    shortcutsStep,
  ];

  const mobileSteps: Tour['steps'] = [
    introStep,
    ...(hasAnyStore ? [] : [firstStoreStep]),
    naviCardStep(`#${ONBOARDING_IDS.naviBottomNav}`, 'top'),
    newSaleLinkStep(`#${ONBOARDING_IDS.newSaleBottomNav}`, 'top'),
  ];

  return {
    desktop: [{ tour: ONBOARDING_TOUR_NAMES.desktop, steps: desktopSteps }],
    mobile: [{ tour: ONBOARDING_TOUR_NAMES.mobile, steps: mobileSteps }],
  };
}
