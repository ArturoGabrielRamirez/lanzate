import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { AccessManagerProvider } from '@/features/access/components';
import { ROLE_PERMISSION_MAP } from '@/features/access/constants';
import type { UserSession } from '@/features/access/types/access';
// Direct file, not the ai-assistant-panel barrel: from a Server Component every 'use client' export of
// the barrel becomes a client reference of this layout, so the chat views (and the Markdown renderer)
// would ship with every private page even though the panel loads them on demand.
import { AiAssistantPanel } from '@/features/ai-assistant/components/ai-assistant-panel/ai-assistant-panel';
import { getFirstStoreIdData } from '@/features/ai-assistant/data';
import { getPathnameWithoutLocale, isAllowedDuringPendingDeletion, requireAuth } from '@/features/auth/utils';
import { hasActiveEmployeeStoreData } from '@/features/employees/data/has-active-employee-store.data';
import { FloatingNavBar } from '@/features/global/components/floating-nav/floating-nav-bar';
import { KeyboardShortcutsProvider } from '@/features/global/components/keyboard-shortcuts';
import { MainContent } from '@/features/global/components/layout/main-content';
import { TooltipProvider } from '@/features/global/components/tooltip/tooltip';
import { BottomNavProvider } from '@/features/global/providers/bottom-nav-provider';
import { DefaultFloatingNavRegistrar, PrivateHeader } from '@/features/layout/components';
import { PrivateHeaderProvider } from '@/features/layout/providers/private-header-provider';
import type { PrivateShellProps } from '@/features/layout/types/private-shell.types';
import { getLegalContentService } from '@/features/legal/services/get-legal-content.service';
import { needsTermsAcceptance } from '@/features/legal/utils/needs-terms-acceptance';
import { OfflineBootstrap } from '@/features/offline/components/offline-bootstrap';
import { OfflineFreshnessStamp } from '@/features/offline/components/offline-freshness-stamp';
import { ConnectivityProvider } from '@/features/offline/providers/connectivity-provider';
import { OfflineQueueProvider } from '@/features/offline/providers/offline-queue-provider';
import { OnboardingAutoStart } from '@/features/onboarding/components/onboarding-auto-start';
import { OnboardingProvider } from '@/features/onboarding/components/onboarding-provider';
import { buildOnboardingSteps } from '@/features/onboarding/constants/build-onboarding-steps';
import { buildOperationsOnboardingSteps } from '@/features/onboarding/constants/build-operations-onboarding-steps';
import { isRecentAccount } from '@/features/onboarding/guides/utils/is-recent-account';
import { isPendingDeletion } from '@/features/profile/utils/deletion-calculator';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

/**
 * PrivateShell
 *
 * Everything that makes a page "inside the app": the authentication and account gates, the
 * access, tooltip, bottom-nav, header and onboarding providers, the private header, the main
 * area, the floating toolbar (mobile nav), the keyboard shortcuts and the Lanzatito assistant.
 *
 * `(private)/layout.tsx` wraps every private route in it, and the 404 for URLs that match no
 * route wraps itself in it when the person is signed in, so both look identical.
 *
 * Gates:
 * - Redirects to login if not authenticated
 * - Terminal gate: redirects to /account-removed (which signs the session
 *   out) if the account was already anonymized by the deletion cron
 * - Deletion gate: restricts a pending deletion to the allowed routes
 * - Re-acceptance gate: redirects to /accept-terms if the accepted Terms version is outdated
 */
export async function PrivateShell({ locale, children }: PrivateShellProps) {
  // Everything that does not depend on the user starts now, at the same time as the auth check,
  // and is awaited further down exactly where it used to be, so every gate keeps its order.
  // Each promise also gets its own no-op `.catch`: if a gate redirects before a promise is
  // awaited and it later rejects, that rejection would otherwise be unhandled. Awaiting the
  // original promise still throws as before.
  const termsPromise = getLegalContentService('TERMS');
  const headersPromise = headers();
  const onboardingTPromise = getTranslations('onboarding');
  termsPromise.catch(() => {});
  headersPromise.catch(() => {});
  onboardingTPromise.catch(() => {});

  const { dbUser } = await requireAuth().catch(() => {
    redirect(`/${locale}/login`);
  });

  // Terminal check: the account finished its 30-day grace period and the
  // SQL cron already anonymized it, but the Supabase Auth user itself
  // isn't purged until Stage 6 (can lag up to ~a day — see
  // docs/account-store-branch-lifecycle.md §7), so a stale-but-still-valid
  // session can land back here. isPendingDeletion() below deliberately
  // excludes isAnonymized (nothing left to cancel at that point), so it
  // would never catch this on its own — redirect to a page that actually
  // signs the session out, instead of silently granting a ghost account
  // full dashboard access for as long as Stage 6 hasn't run yet.
  if (dbUser.isAnonymized) {
    redirect(`/${locale}/account-removed`);
  }

  // Deletion gate: if the user has a pending deletion, restrict access to
  // /profile/danger and the order-management routes carved out by
  // isAllowedDuringPendingDeletion (same predicate proxy.ts uses — kept in
  // one place so the two checks can't drift). The x-pathname header is
  // injected by the proxy and still carries the locale prefix.
  const headersList = await headersPromise;
  const currentPath = getPathnameWithoutLocale(headersList.get('x-pathname') ?? '');
  const hasPendingDeletion = isPendingDeletion(dbUser);

  if (hasPendingDeletion && currentPath && !isAllowedDuringPendingDeletion(currentPath)) {
    redirect(`/${locale}/profile/danger`);
  }

  // Re-acceptance gate: redirect to accept-terms if user's accepted version
  // is older than the currently published Terms version.
  // accept-terms lives in (legal) route group, outside (private), so this
  // redirect never triggers a loop.
  const termsContent = await termsPromise;
  // It also fires when the user has no birth date saved yet (18+ check), even with no published terms.
  if (needsTermsAcceptance(dbUser, termsContent?.version)) {
    // Carry the page they were headed to through as `?redirect=` (same
    // mechanism app/auth/callback/route.ts uses) so AcceptTermsButton can
    // send them back there instead of always landing on /dashboard.
    const redirectQuery = currentPath ? `?redirect=${encodeURIComponent(currentPath)}` : '';
    redirect(`/${locale}/accept-terms${redirectQuery}`);
  }

  // Both need the user and neither needs the other, so they run together, and only after the
  // gates above (no point reading them for an anonymized or pending-deletion account).
  //
  // Subscription: determines the account type.
  // First owned store: default store context for the Lanzatito AI assistant panel on all admin
  // pages. Together with an active seat as an employee it is the "does this account have a store
  // yet" signal for the onboarding tour (gates the auto-start and the "create your first store"
  // step): an employee owns no store, but the tour must not hijack them to /dashboard.
  const [subscription, defaultStoreId, hasEmployeeStore] = await Promise.all([
    getUserSubscriptionData(dbUser.id),
    getFirstStoreIdData(dbUser.id),
    hasActiveEmployeeStoreData(dbUser.id),
  ]);
  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;
  const hasAnyStore = !!defaultStoreId || hasEmployeeStore;
  // An employee owns no store: only an owned one counts for the guides that are for store owners.
  const hasOwnStore = !!defaultStoreId;
  // Account younger than 14 days (decision D1). An unreadable date counts as not recent.
  const recentAccount = isRecentAccount(dbUser.createdAt);

  // Build user session for AccessManagerProvider
  const userSession: UserSession = {
    id: dbUser.id,
    email: dbUser.email,
    roles: [accountType],
    permissions: [],
  };

  const onboardingT = await onboardingTPromise;
  const dashboardOnboardingSteps = buildOnboardingSteps({
    copy: {
      intro: { title: onboardingT('intro.title'), content: onboardingT('intro.content') },
      firstStore: { title: onboardingT('firstStore.title'), content: onboardingT('firstStore.content') },
      naviCard: { title: onboardingT('naviCard.title'), content: onboardingT('naviCard.content') },
      newSaleLink: { title: onboardingT('newSaleLink.title'), content: onboardingT('newSaleLink.content') },
      shortcuts: { title: onboardingT('shortcuts.title'), content: onboardingT('shortcuts.content') },
    },
    hasAnyStore,
  });
  const operationsStepCopy = (key: string) => ({
    title: onboardingT(`operations.${key}.title`),
    content: onboardingT(`operations.${key}.content`),
  });
  const operationsOnboardingSteps = buildOperationsOnboardingSteps({
    home: operationsStepCopy('home'),
    history: operationsStepCopy('history'),
    newSale: operationsStepCopy('newSale'),
    analytics: operationsStepCopy('analytics'),
    settingsMobile: operationsStepCopy('settingsMobile'),
    branches: { title: onboardingT('operations.branches.title'), content: onboardingT('operations.branches.content') },
    employees: { title: onboardingT('operations.employees.title'), content: onboardingT('operations.employees.content') },
    products: { title: onboardingT('operations.products.title'), content: onboardingT('operations.products.content') },
    orders: { title: onboardingT('operations.orders.title'), content: onboardingT('operations.orders.content') },
    settings: { title: onboardingT('operations.settings.title'), content: onboardingT('operations.settings.content') },
  });
  const onboardingSteps = [...dashboardOnboardingSteps, ...operationsOnboardingSteps];

  return (
    <AccessManagerProvider user={userSession} rolePermissionMap={ROLE_PERMISSION_MAP}>
      <TooltipProvider>
        {/* Connectivity and the queue of what was done without connection: one instance for the whole private area, above the header and the POS (spec 4.9, 4.10) */}
        <ConnectivityProvider>
          <OfflineQueueProvider>
            <OfflineBootstrap />
            <OfflineFreshnessStamp />
            <BottomNavProvider>
              <PrivateHeaderProvider>
                <OnboardingProvider
                  steps={onboardingSteps}
                  userId={dbUser.id}
                  hasAnyStore={hasAnyStore}
                  hasOwnStore={hasOwnStore}
                  isRecentAccount={recentAccount}
                >
                  <OnboardingAutoStart hasAnyStore={hasAnyStore} />
                  <DefaultFloatingNavRegistrar />
                  <PrivateHeader />
                  <MainContent>
                    <div className="absolute inset-0 bg-grid-pattern mask-radial-from-20% mask-radial-to-80% pointer-events-none" />
                    {children}
                  </MainContent>
                  <FloatingNavBar />
                  <KeyboardShortcutsProvider />
                  {/* Lanzatito AI assistant — fixed floating panel on all admin pages */}
                  <AiAssistantPanel
                    initialStoreId={defaultStoreId}
                    userId={dbUser.id}
                    planType={accountType}
                  />
                </OnboardingProvider>
              </PrivateHeaderProvider>
            </BottomNavProvider>
          </OfflineQueueProvider>
        </ConnectivityProvider>
      </TooltipProvider>
    </AccessManagerProvider>
  );
}
