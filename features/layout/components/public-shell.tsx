import { CookiePanel } from '@/features/global/components/cookie-banner/cookie-banner';
import { IndustrialLandingFooter } from '@/features/landing/components/industrial/landing-footer';
import { IndustrialLandingHeader } from '@/features/landing/components/industrial/landing-header';
import { LAYOUT_PRIVACY_ROUTE, LAYOUT_TERMS_ROUTE } from '@/features/layout/constants/routes';
import type { PublicShellProps } from '@/features/layout/types/public-shell.types';
import { OfflineSessionWatcher } from '@/features/offline/components/offline-session-watcher';

/**
 * PublicShell
 *
 * The frame of every public page: grid background, landing header, a main area that grows to
 * fill the space, landing footer and the cookie banner. `(public)/layout.tsx` wraps the public
 * routes in it, and the 404 for unmatched URLs wraps itself in it for anonymous visitors, so
 * both look identical.
 */
export function PublicShell({ children }: PublicShellProps) {
  return (
    <>
      {/* Safety net: with no session cookie, the pages saved for offline use are cleared (never on the storefront) */}
      <OfflineSessionWatcher />

      {/* Background pattern layer: subtle grid with primary color tint */}
      <div className="absolute inset-0 bg-grid-pattern mask-radial-from-20% mask-radial-to-80% pointer-events-none" />

      <IndustrialLandingHeader />

      {/* Individual pages implement their own container structure */}
      <main className="grow flex z-1">
        {children}
      </main>

      <IndustrialLandingFooter />

      {/* Cookie consent banner: shown on first visit, dismissed via localStorage */}
      <CookiePanel
        privacyHref={LAYOUT_PRIVACY_ROUTE}
        termsHref={LAYOUT_TERMS_ROUTE}
      />
    </>
  );
}
