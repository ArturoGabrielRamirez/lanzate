import { redirect } from 'next/navigation';

import { AccessManagerProvider } from '@/features/access/components';
import { ROLE_PERMISSION_MAP } from '@/features/access/constants';
import type { UserSession } from '@/features/access/types/access';
import { requireAuth } from '@/features/auth/utils';
import { BottomNavBar } from '@/features/global/components/bottom-nav';
import { MainContent } from '@/features/global/components/layout/main-content';
import { BottomNavProvider } from '@/features/global/providers/bottom-nav-provider';
import { KeyboardShortcutsProvider, GlobalShortcutsStatusBar } from '@/features/global/components/keyboard-shortcuts';
import { DefaultBottomNavRegistrar, PrivateHeader } from '@/features/layout/components';
import type { AppLayoutPropsWithParams, LocaleParams } from '@/features/layout/types';
import { TooltipProvider } from '@/features/shadcn/components/ui/tooltip';
import { DEFAULT_ACCOUNT_TYPE } from '@/features/subscriptions/config';
import { getUserSubscriptionData } from '@/features/subscriptions/data';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Private Layout
 *
 * Layout for authenticated private routes (dashboard, stores, profile, new-sale).
 * Provides access control context and renders the private header.
 *
 * Features:
 * - Authenticates user via Supabase Auth
 * - Redirects to login if not authenticated
 * - Wraps children with AccessManagerProvider
 * - Passes user session with accountType as role
 * - Renders PrivateHeader navigation
 */
export default async function PrivateLayout({
  children,
  params,
}: AppLayoutPropsWithParams<LocaleParams>) {
  const { locale } = await params;

  const { dbUser } = await requireAuth().catch(() => {
    redirect(`/${locale}/login`);
  });

  // Get user's subscription to determine account type
  const subscription = await getUserSubscriptionData(dbUser.id);
  const accountType = subscription?.accountType ?? DEFAULT_ACCOUNT_TYPE;

  // Build user session for AccessManagerProvider
  const userSession: UserSession = {
    id: dbUser.id,
    email: dbUser.email,
    roles: [accountType],
    permissions: [],
  };

  return (
    <AccessManagerProvider user={userSession} rolePermissionMap={ROLE_PERMISSION_MAP}>
      <TooltipProvider>
        <BottomNavProvider>
          <DefaultBottomNavRegistrar />
          <PrivateHeader />
          <MainContent>
            <div className="absolute inset-0 bg-grid-pattern mask-radial-from-20% mask-radial-to-80% pointer-events-none" />
            {children}
          </MainContent>
          <BottomNavBar />
          <KeyboardShortcutsProvider />
          <GlobalShortcutsStatusBar />
        </BottomNavProvider>
      </TooltipProvider>
    </AccessManagerProvider>
  );
}
