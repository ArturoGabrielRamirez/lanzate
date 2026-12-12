
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import type { OnboardingCopy } from '@/features/onboarding/types/onboarding.types';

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
 * copy. The whole tour stays on /dashboard — StoreStatsContainer already
 * renders the same StoresGrid there (with the create-store card and the
 * Navi card) that the stores list page does, and the header/bottom-nav are
 * shared across every private route, so no step needs to navigate anywhere.
 * useOnboardingTour.startTour() navigates to /dashboard first if the tour
 * is replayed from elsewhere, before any step is shown.
 *
 * The "create your first store" step is omitted entirely (not just hidden)
 * when the account already has a store — e.g. a manual "replay tour" for an
 * existing user — because its target won't be in the DOM in that case, and
 * NextStep has no auto-skip for a selector that never appears.
 *
 * Returns BOTH tour definitions in one flat array — this is passed to
 * `<NextStep steps={...}>` as-is and never changes based on viewport.
 * useIsMobile() only resolves after mount, so if the `steps` prop itself
 * were swapped between a desktop-only and mobile-only array based on it,
 * an auto-start firing in that same window could call startNextStep() with
 * a tour name the (just-swapped) array no longer contains, crashing the
 * card on `step` being undefined. Keeping both tours always present sidesteps
 * that race entirely; only the tour *name* passed to startNextStep() needs
 * isMobile, which is a one-time read with no shared-state fallout if stale.
 */
export function buildOnboardingSteps({ copy, hasAnyStore }: BuildOnboardingStepsArgs): Tour[] {
  const introStep: Tour['steps'][number] = {
    icon: '👋',
    title: copy.intro.title,
    content: copy.intro.content,
    selector: `#${ONBOARDING_IDS.introAnchor}`,
    // The brand logo sits at the far left of the header. NextStep's plain
    // 'bottom' side horizontally CENTERS the card on the target with no
    // viewport-edge clamping, which pushes most of a ~90vw-wide card off
    // the left edge on narrow viewports. 'bottom-left' aligns the card's
    // left edge with the target's left edge instead, extending rightward.
    side: 'bottom-left',
  };

  const firstStoreStep = (side: Tour['steps'][number]['side']): Tour['steps'][number] => ({
    icon: '🏬',
    title: copy.firstStore.title,
    content: copy.firstStore.content,
    selector: `#${ONBOARDING_IDS.firstStoreButton}`,
    side,
    selectorRetryAttempts: 5,
    selectorRetryDelay: 250,
  });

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
    ...(hasAnyStore ? [] : [firstStoreStep('bottom')]),
    naviCardStep(`#${ONBOARDING_IDS.naviCardDesktop}`, 'left'),
    newSaleLinkStep(`#${ONBOARDING_IDS.newSaleDesktopLink}`, 'bottom'),
    shortcutsStep,
  ];

  // Same horizontal-centering caveat as introStep applies to every mobile
  // step: NextStep centers 'top'/'bottom' cards on the target with no
  // viewport-edge clamping, so each target's actual screen position decides
  // which side to use. The create-store card spans most of the viewport
  // width with its button left-of-center — bottom-left. In the bottom nav,
  // "new sale" is the middle icon, so a plain centered 'top' keeps the card
  // inside the viewport; Navi is the last icon (near the right edge) — top-right.
  const mobileSteps: Tour['steps'] = [
    introStep,
    ...(hasAnyStore ? [] : [firstStoreStep('bottom-left')]),
    naviCardStep(`#${ONBOARDING_IDS.naviBottomNav}`, 'top-right'),
    newSaleLinkStep(`#${ONBOARDING_IDS.newSaleBottomNav}`, 'top'),
  ];

  return [
    { tour: ONBOARDING_TOUR_NAMES.desktop, steps: desktopSteps },
    { tour: ONBOARDING_TOUR_NAMES.mobile, steps: mobileSteps },
  ];
}
