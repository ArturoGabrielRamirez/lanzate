/**
 * Private Header Navigation (Server Component)
 *
 * Main navigation bar for authenticated users.
 * Composes client components for interactive elements.
 */

import { Suspense } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { Brand } from '@/features/global/components/brand/brand';
import { ShortcutsToggle, WithShortcut } from '@/features/global/components/keyboard-shortcuts';
import { ShortcutsHeaderBar } from '@/features/global/components/keyboard-shortcuts/shortcuts-header-bar';
import { DesktopNavLinks } from '@/features/layout/components/desktop-nav-links';
import { LanguageSwitcher } from '@/features/layout/components/language-switcher';
import { PrivateHeaderNavScrollContainer } from '@/features/layout/components/private-header-nav-scroll-container';
import { ThemeToggle } from '@/features/layout/components/theme-toggle';
import { UserAvatarContainer } from '@/features/layout/components/user-avatar-container';
import { UserAvatarSkeleton } from '@/features/layout/components/user-avatar-skeleton';
import { AccountNotificationBellContainer } from '@/features/notifications/components';
import { OfflineStatusIndicator } from '@/features/offline/components/offline-status-indicator';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { Link } from '@/i18n/navigation';

export function PrivateHeaderNav() {
  return (
    <PrivateHeaderNavScrollContainer>
      {/* Grid cell 1 — Brand, left-aligned (auto width). Also the onboarding
          tour's intro anchor — present on every private route, so the tour
          can always find a starting point regardless of where it begins. */}
      <div className="flex items-center" id={ONBOARDING_IDS.introAnchor}>
        <Link href={AUTH_DASHBOARD_ROUTE}>
          <Brand />
        </Link>
      </div>

      {/* Grid cell 2 — Nav links: 1fr, shrinks left when right group needs more room */}
      <DesktopNavLinks className="justify-center min-w-0" />

      {/* Grid cell 3 — right-aligned; shortcuts bar can clip, controls are always visible */}
      <div className="flex items-center gap-2 justify-end">
        {/* Shortcuts bar: clippable section — min-w-0 + overflow-hidden contain it within 1fr */}
        <div className="hidden lg:flex items-center gap-2 min-w-0 overflow-hidden shrink">
          <ShortcutsHeaderBar />
          <span className="h-4 w-px bg-border/40 shrink-0" />
        </div>
        {/* Fixed controls: shrink-0 so they're never clipped */}
        <div className="hidden lg:flex shrink-0">
          <ShortcutsToggle />
        </div>
        <WithShortcut letter="I">
          <LanguageSwitcher />
        </WithShortcut>
        <WithShortcut letter="Y">
          <ThemeToggle />
        </WithShortcut>
        {/* Global offline indicator (pending / synced / rejected), before the bell */}
        <OfflineStatusIndicator />
        <Suspense fallback={null}>
          <AccountNotificationBellContainer />
        </Suspense>
        <Suspense fallback={<UserAvatarSkeleton />}>
          <UserAvatarContainer />
        </Suspense>
      </div>
    </PrivateHeaderNavScrollContainer>
  );
}
