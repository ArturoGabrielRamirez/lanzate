import { NextStepProvider } from 'nextstepjs';

import { ScrollAutoHideHeader } from '@/features/global/components/auto-hide-header/scroll-auto-hide-header';
import { CookiePanel } from '@/features/global/components/cookie-banner/cookie-banner';
import { IndustrialLandingFooter } from '@/features/landing/components/industrial/landing-footer';
import { IndustrialLandingHeader } from '@/features/landing/components/industrial/landing-header';
import { LAYOUT_PRIVACY_ROUTE, LAYOUT_TERMS_ROUTE } from '@/features/layout/constants/routes';
import type { LocaleLayoutPropsWithParams } from '@/features/layout/types';
import { MinimalAppHeader } from '@/features/user-profile/components/minimal-app-header';
import { createClient } from '@/lib/supabase/server';

/**
 * Layout for the `/u/[username]` public profile family.
 *
 * Lives outside the `(public)` route group on purpose: that group's layout
 * renders IndustrialLandingHeader unconditionally for every child (landing,
 * login, signup, legal pages, ...), and this is the one route in the app
 * that needs its header to depend on viewer auth state — see
 * MinimalAppHeader for why. The URL is unaffected by the move (`u` was
 * already a real segment, not a route group).
 *
 * Anonymous viewer: keep the landing header — a legitimate entry point for
 * someone who followed a shared profile link and has no account yet. Its
 * content width is overridden to `container px-4` (instead of the landing
 * page's fixed 1280px frame) so it lines up with this page's body, which is
 * built on the same `container mx-auto px-4` pattern, not landing sections.
 * Authenticated viewer: swap it for MinimalAppHeader (no marketing nav).
 *
 * Background grid, footer, and cookie panel are unchanged from the
 * (public) layout for both viewer states — only the header is auth-aware.
 */
export default async function UserProfileLayout({ children }: LocaleLayoutPropsWithParams) {
  let isAuthenticated = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    isAuthenticated = Boolean(data.user);
  } catch {
    // Non-fatal: default to anonymous chrome so the page still loads
  }

  // The avatar menu in MinimalAppHeader reads the onboarding tour (useNextStep), which needs a
  // NextStepProvider. The tour itself only runs inside the (private) layout's OnboardingProvider,
  // so here an empty provider is enough: "Replay tour" goes to the dashboard without starting it.
  return (
    <NextStepProvider>
      <div className="absolute inset-0 bg-grid-pattern mask-radial-from-20% mask-radial-to-80% pointer-events-none" />

      {isAuthenticated ? (
        <MinimalAppHeader />
      ) : (
        <ScrollAutoHideHeader as="div">
          <IndustrialLandingHeader contentClassName="container border-x border-border px-4" />
        </ScrollAutoHideHeader>
      )}

      <main className="grow flex z-1">
        {children}
      </main>

      <IndustrialLandingFooter contentClassName="container border-x border-border px-4" />

      <CookiePanel
        privacyHref={LAYOUT_PRIVACY_ROUTE}
        termsHref={LAYOUT_TERMS_ROUTE}
      />
    </NextStepProvider>
  );
}
