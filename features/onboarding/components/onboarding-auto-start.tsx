'use client';

import { useNextStep } from 'nextstepjs';
import { useContext, useEffect, useRef, useSyncExternalStore } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { MOBILE_BREAKPOINT } from '@/features/global/hooks/use-mobile';
import { ONBOARDING_TOUR_NAMES } from '@/features/onboarding/constants/build-onboarding-steps';
import { OnboardingReplayContext } from '@/features/onboarding/contexts/onboarding-replay-context';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_PRIORITY, TOUR_CLAIM_IDS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { isOnboardingCompleted, subscribeOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import { usePathname } from '@/i18n/navigation';

const DASHBOARD_TOUR_NAMES: ReadonlyArray<string> = [ONBOARDING_TOUR_NAMES.desktop, ONBOARDING_TOUR_NAMES.mobile];

/**
 * Starts the dashboard tour (Navi, new sale, shortcuts) when it is its turn. Mounted in the shell, so it
 * does NOT unmount when the route changes: everything here is driven by effects that react to the route.
 *
 * Two cases ask for the tour, both only on /dashboard and without navigating anywhere:
 * - Automatic: the account owns a store, is recent (decision D1) and has no `dashboard` completion flag.
 * - Replay: "Replay tour" set `replayRequested`; no recent-account or flag check (it is an explicit action).
 *
 * The tour never starts over another guide: it claims a place in the guide manager (priority 20, behind
 * "store ready" and the welcome dialog) and starts only when the manager gives it the turn. Claim and start
 * are two separate effects: if one effect did both, the cleanup that runs when `activeId` changes would
 * release the claim it just won.
 */
export function OnboardingAutoStart() {
  const { userId, hasOwnStore, isRecentAccount } = useContext(OnboardingUserContext);
  const { replayRequested, setReplayRequested } = useContext(OnboardingReplayContext);
  const { activeId, claim, release } = useGuideManager();
  const { startNextStep, closeNextStep, isNextStepVisible, currentTour } = useNextStep();
  const pathname = usePathname();

  const isCompleted = useSyncExternalStore(
    subscribeOnboardingCompleted,
    () => isOnboardingCompleted('dashboard', userId),
    // Server snapshot = "already seen", so nothing is claimed before mounting.
    () => true,
  );

  const isDashboard = pathname === AUTH_DASHBOARD_ROUTE;
  const wantsAutoStart = userId !== '' && hasOwnStore && isRecentAccount && !isCompleted;
  const shouldClaim = isDashboard && (replayRequested || wantsAutoStart);

  // "Dashboard tour is running", read by the effects through a ref so they do not depend on it. It is
  // assigned in the render body on purpose, not in an effect: when the replay request is consumed the claim
  // condition can turn false in the very render in which the tour opens, and the cleanup below must already
  // see the tour as running or it would drop the claim of a tour that just started.
  const dashboardTourRunning = isNextStepVisible && currentTour !== null && DASHBOARD_TOUR_NAMES.includes(currentTour);
  const runningRef = useRef(false);
  // eslint-disable-next-line react-hooks/refs -- must be current during this render, see comment above
  runningRef.current = dashboardTourRunning;

  // Claim effect: depends only on the condition. Its cleanup runs when the condition stops holding (left
  // /dashboard, flag set, lost the store...) and gives the claim back, unless the tour is running: then
  // `finish` in OnboardingTourHost releases it when the tour ends.
  useEffect(() => {
    if (!shouldClaim) return;
    claim(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour);
    return () => {
      if (!runningRef.current) release(TOUR_CLAIM_IDS.dashboardTour);
    };
  }, [shouldClaim, claim, release]);

  // Start effect: depends on whose turn it is. `startedRef` guards against Strict Mode running it twice before
  // `isNextStepVisible` updates; it is set before `startNextStep` and cleared when the turn goes to someone else.
  const startedRef = useRef(false);
  useEffect(() => {
    if (activeId !== TOUR_CLAIM_IDS.dashboardTour) {
      startedRef.current = false;
      return;
    }
    if (runningRef.current) {
      // Already open (for example a replay while the tour is showing): the request has been served.
      if (replayRequested) setReplayRequested(false);
      return;
    }
    if (startedRef.current) return;
    startedRef.current = true;
    // Synchronous viewport read, not useIsMobile(): that hook only resolves after its own mount effect.
    const isMobile = window.innerWidth < MOBILE_BREAKPOINT;
    startNextStep(isMobile ? ONBOARDING_TOUR_NAMES.mobile : ONBOARDING_TOUR_NAMES.desktop);
    // The replay request is consumed only here, when the tour really starts: while another guide has the turn
    // it is kept.
    if (replayRequested) setReplayRequested(false);
  }, [activeId, replayRequested, setReplayRequested, startNextStep]);

  // Late navigation: if the route changes while the tour is open (for example "Manage my store" took longer than
  // the safety net and the navigation arrived after the tour started) its targets no longer exist. Close it
  // without marking it as seen, and give the turn back (the claim effect did not, because the tour was running).
  const previousPathnameRef = useRef(pathname);
  useEffect(() => {
    const changed = previousPathnameRef.current !== pathname;
    previousPathnameRef.current = pathname;
    if (changed && runningRef.current) {
      closeNextStep();
      release(TOUR_CLAIM_IDS.dashboardTour);
    }
  }, [pathname, closeNextStep, release]);

  // Stale replay request: "Replay tour" from another route leaves the request AND navigates to /dashboard, so
  // "not on /dashboard yet" is legitimate. What is not: the user ends up on a route that is neither where the
  // request was made nor /dashboard (or leaves /dashboard while another guide still holds the turn). Then the
  // request is dropped, otherwise the tour would start by itself the next time the dashboard opens. The route
  // where the request was first seen is the reference, so the hop towards /dashboard never clears it.
  const replayOriginRef = useRef<string | null>(null);
  useEffect(() => {
    if (!replayRequested) {
      replayOriginRef.current = null;
      return;
    }
    if (replayOriginRef.current === null) {
      replayOriginRef.current = pathname;
      return;
    }
    if (pathname !== replayOriginRef.current && !isDashboard && !runningRef.current) {
      replayOriginRef.current = null;
      setReplayRequested(false);
    }
  }, [replayRequested, pathname, isDashboard, setReplayRequested]);

  return null;
}
