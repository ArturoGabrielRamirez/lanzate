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
import { Link } from '@/i18n/navigation';

export function PrivateHeaderNav() {
  return (
    <PrivateHeaderNavScrollContainer>
      {/* Brand — left anchor, same as original */}
      <Link href={AUTH_DASHBOARD_ROUTE}>
        <Brand />
      </Link>

      {/* Center: nav links + contextual shortcuts side by side, centered as a group */}
      <div className="flex-1 flex items-center justify-center px-4 min-w-0">
        <DesktopNavLinks />
        <div className="hidden lg:flex items-center min-w-0 overflow-hidden">
          <span className="mx-3 h-4 w-px bg-border/40 shrink-0" />
          <ShortcutsHeaderBar />
        </div>
      </div>

      {/* Right: shortcuts toggle (leftmost, adjacent to bar) + toggles + avatar */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden lg:flex">
          <ShortcutsToggle />
        </div>
        <WithShortcut letter="I">
          <LanguageSwitcher />
        </WithShortcut>
        <WithShortcut letter="W">
          <ThemeToggle />
        </WithShortcut>
        <Suspense fallback={<UserAvatarSkeleton />}>
          <UserAvatarContainer />
        </Suspense>
      </div>
    </PrivateHeaderNavScrollContainer>
  );
}
