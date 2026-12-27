import { Suspense } from 'react';

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { ScrollAutoHideHeader } from '@/features/global/components/auto-hide-header/scroll-auto-hide-header';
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
 * unobtrusive, and slides away on scroll like PrivateHeaderShell (ScrollAutoHideHeader).
 *
 * Uses the `container mx-auto px-4` pattern (same as the page body below —
 * see user-profile-header.tsx / page.tsx) rather than IndustrialLandingHeader's
 * fixed `max-w-[1280px]` frame, so its content edges line up with the rest
 * of the page instead of the landing "sheet" width.
 */
export function MinimalAppHeader() {
  return (
    <ScrollAutoHideHeader className="border-b border-border bg-card/95 backdrop-blur-sm">
      <div className="container mx-auto flex w-full items-center justify-between gap-4 border-x border-border px-4 py-4">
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
    </ScrollAutoHideHeader>
  );
}
