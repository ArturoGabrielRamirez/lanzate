/**
 * OnboardingProvider / OnboardingTourHost (first-time guidance, stage 1)
 *
 * NextStep is replaced by a stub that exposes the `onComplete` / `onSkip` props the host passes.
 * A probe claims the dashboard / operations tour turn in the guide manager; finishing the tour must
 * mark its completion flag AND release the turn. Also: the user context gets its new fields.
 * The provider also mounts StoreCreatedGuideProvider (intl + router), so it renders through render-with-intl.
 */

import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useContext, useEffect } from 'react';

import { render as rtlRender } from '@/__tests__/helpers/render-with-intl';
import { OnboardingReplayContext } from '@/features/onboarding/contexts/onboarding-replay-context';
import { OnboardingUserContext } from '@/features/onboarding/contexts/onboarding-user-context';
import { GUIDE_PRIORITY, TOUR_CLAIM_IDS } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { useGuideManager } from '@/features/onboarding/guides/providers/guide-manager-provider';
import { isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';

import type { ReactNode } from 'react';

interface StubProps {
  onComplete?: (tourName: string | null) => void;
  onSkip?: (step: number, tourName: string | null) => void;
  children?: ReactNode;
}
const captured: { props: StubProps | null } = { props: null };

mock.module('nextstepjs', () => ({
  NextStepProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  NextStep: (props: StubProps) => {
    captured.props = props;
    return <>{props.children}</>;
  },
  useNextStep: () => ({ isNextStepVisible: false, currentStep: 0 }),
}));

// The in-memory fallback of onboarding-storage outlives localStorage.clear(), so each test gets its own user.
let USER = 'user-provider-0';
let userCounter = 0;

const seen: {
  active: string | null;
  context: { userId: string; hasAnyStore: boolean; hasOwnStore: boolean; isRecentAccount: boolean } | null;
} = { active: null, context: null };

function Probe({ claimId, priority }: { claimId: string; priority: number }) {
  const { claim, activeId } = useGuideManager();
  const context = useContext(OnboardingUserContext);
  useEffect(() => {
    seen.active = activeId;
    seen.context = context;
  });
  useEffect(() => {
    claim(claimId, priority);
  }, [claim, claimId, priority]);
  return null;
}

async function renderProvider(claimId: string, priority: number, extra: Record<string, boolean> = {}) {
  const { OnboardingProvider } = await import('@/features/onboarding/components/onboarding-provider');
  return rtlRender(
    <OnboardingProvider steps={[]} userId={USER} {...extra}>
      <Probe claimId={claimId} priority={priority} />
    </OnboardingProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  userCounter += 1;
  USER = `user-provider-${userCounter}`;
  captured.props = null;
  seen.active = null;
  seen.context = null;
});
afterEach(cleanup);

describe('OnboardingProvider', () => {
  it('passes the user context with defaults in false', async () => {
    await renderProvider(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour);
    expect(seen.context).toEqual({ userId: USER, hasAnyStore: false, hasOwnStore: false, isRecentAccount: false });
  });

  it('passes hasAnyStore / hasOwnStore / isRecentAccount to the context', async () => {
    await renderProvider(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour, {
      hasAnyStore: true,
      hasOwnStore: true,
      isRecentAccount: true,
    });
    expect(seen.context).toEqual({ userId: USER, hasAnyStore: true, hasOwnStore: true, isRecentAccount: true });
  });

  it('mounts the guide manager above the tour host: a child can claim and gets the turn', async () => {
    await renderProvider(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });
});

describe('OnboardingTourHost (through OnboardingProvider)', () => {
  it('onComplete of the dashboard tour marks "dashboard" and releases its turn', async () => {
    await renderProvider(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
    act(() => captured.props?.onComplete?.('dashboard-onboarding-desktop'));
    expect(isOnboardingCompleted('dashboard', USER)).toBe(true);
    expect(isOnboardingCompleted('operations', USER)).toBe(false);
    expect(seen.active).toBeNull();
  });

  it('onSkip of the dashboard tour marks "dashboard" and releases its turn', async () => {
    await renderProvider(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour);
    act(() => captured.props?.onSkip?.(2, 'dashboard-onboarding-mobile'));
    expect(isOnboardingCompleted('dashboard', USER)).toBe(true);
    expect(seen.active).toBeNull();
  });

  it('onComplete of the operations tour marks "operations" and releases the operations turn', async () => {
    await renderProvider(TOUR_CLAIM_IDS.operationsTour, GUIDE_PRIORITY.operationsTour);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.operationsTour);
    act(() => captured.props?.onComplete?.('operations-onboarding-desktop'));
    expect(isOnboardingCompleted('operations', USER)).toBe(true);
    expect(isOnboardingCompleted('dashboard', USER)).toBe(false);
    expect(seen.active).toBeNull();
  });

  it('onSkip of the operations tour marks "operations" and releases the operations turn', async () => {
    await renderProvider(TOUR_CLAIM_IDS.operationsTour, GUIDE_PRIORITY.operationsTour);
    act(() => captured.props?.onSkip?.(0, 'operations-onboarding-mobile'));
    expect(isOnboardingCompleted('operations', USER)).toBe(true);
    expect(seen.active).toBeNull();
  });

  it('finishing the dashboard tour does not release another guide that holds the turn', async () => {
    await renderProvider('welcome-dialog', GUIDE_PRIORITY.welcomeDialog);
    act(() => captured.props?.onComplete?.('dashboard-onboarding-desktop'));
    expect(seen.active).toBe('welcome-dialog');
  });

  it('a null tour name does nothing (no flag, no release)', async () => {
    await renderProvider(TOUR_CLAIM_IDS.dashboardTour, GUIDE_PRIORITY.dashboardTour);
    act(() => captured.props?.onComplete?.(null));
    act(() => captured.props?.onSkip?.(0, null));
    expect(isOnboardingCompleted('dashboard', USER)).toBe(false);
    expect(isOnboardingCompleted('operations', USER)).toBe(false);
    expect(seen.active).toBe(TOUR_CLAIM_IDS.dashboardTour);
  });
});

describe('OnboardingProvider: replay request (stage 2B)', () => {
  it('exposes replayRequested (false at first) and a setter that changes it; outside the provider it is inert', async () => {
    const { OnboardingProvider } = await import('@/features/onboarding/components/onboarding-provider');
    const api: { value: { replayRequested: boolean; setReplayRequested: (v: boolean) => void } | null } = { value: null };
    function ReplayProbe() {
      const value = useContext(OnboardingReplayContext);
      useEffect(() => {
        api.value = value;
      });
      return null;
    }
    rtlRender(
      <OnboardingProvider steps={[]} userId={USER}>
        <ReplayProbe />
      </OnboardingProvider>,
    );
    expect(api.value?.replayRequested).toBe(false);
    act(() => api.value?.setReplayRequested(true));
    expect(api.value?.replayRequested).toBe(true);
    act(() => api.value?.setReplayRequested(false));
    expect(api.value?.replayRequested).toBe(false);
  });

  it('outside the provider the context is inert (false, setter does nothing)', () => {
    const api: { value: { replayRequested: boolean; setReplayRequested: (v: boolean) => void } | null } = { value: null };
    function ReplayProbe() {
      const value = useContext(OnboardingReplayContext);
      useEffect(() => {
        api.value = value;
      });
      return null;
    }
    rtlRender(<ReplayProbe />);
    expect(api.value?.replayRequested).toBe(false);
    expect(() => api.value?.setReplayRequested(true)).not.toThrow();
  });
});
