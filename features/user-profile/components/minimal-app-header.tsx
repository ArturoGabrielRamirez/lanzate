import { Suspense } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { Brand } from '@/features/global/components/brand/brand';
import { LanguageSwitcher } from '@/features/layout/components/language-switcher';
import { ThemeToggle } from '@/features/layout/components/theme-toggle';
import { UserAvatarContainer } from '@/features/layout/components/user-avatar-container';
import { UserAvatarSkeleton } from '@/features/layout/components/user-avatar-skeleton';
import { Link } from '@/i18n/navigation';

/**
 * Minimal header for authenticated viewers on public-but-app-aware routes
 * (currently just `/u/[username]`). Unlike IndustrialLandingHeader, it has no
 * marketing nav — a logged-in user landing here from inside the app (e.g. a
 * seller checking a buyer's profile from an order) has no use for anchors
 * into the landing page, and that nav was a dead end with no way back.
 *
 * Brand links to the dashboard instead of the landing home for the same
 * reason. Visually matches IndustrialLandingHeader/PrivateHeaderShell
 * (sticky, border-b, bg-card/95, backdrop-blur) to keep the chrome swap
 * unobtrusive.
 */
export function MinimalAppHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-4 py-4 md:px-10 lg:px-16">
        <Link href={AUTH_DASHBOARD_ROUTE} className="shrink-0">
          <Brand size="sm" />
        </Link>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex sm:items-center sm:gap-2">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
          <Suspense fallback={<UserAvatarSkeleton />}>
            <UserAvatarContainer />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
