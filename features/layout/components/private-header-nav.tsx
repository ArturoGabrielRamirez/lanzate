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
import { DesktopNavLinks } from '@/features/layout/components/desktop-nav-links';
import { LanguageSwitcher } from '@/features/layout/components/language-switcher';
import { PrivateHeaderNavScrollContainer } from '@/features/layout/components/private-header-nav-scroll-container';
import { ThemeToggle } from '@/features/layout/components/theme-toggle';
import { UserAvatarContainer } from '@/features/layout/components/user-avatar-container';
import { UserAvatarSkeleton } from '@/features/layout/components/user-avatar-skeleton';
import { Link } from '@/i18n/navigation';

export function PrivateHeaderNav() {
  return (
    <PrivateHeaderNavScrollContainer>
      <Link href={AUTH_DASHBOARD_ROUTE}>
        <Brand />
      </Link>
      <DesktopNavLinks />
      <div className="flex items-center gap-2">
        <WithShortcut letter="I">
          <LanguageSwitcher />
        </WithShortcut>
        <WithShortcut letter="W">
          <ThemeToggle />
        </WithShortcut>
        <div className="hidden lg:flex">
          <ShortcutsToggle />
        </div>
        <Suspense fallback={<UserAvatarSkeleton />}>
          <UserAvatarContainer />
        </Suspense>
      </div>
    </PrivateHeaderNavScrollContainer>
  );
}
