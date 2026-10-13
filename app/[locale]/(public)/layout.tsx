import { CookiePanel } from '@/features/global/components/cookie-banner/cookie-banner';
import { IndustrialLandingFooter } from '@/features/landing/components/industrial/landing-footer';
import { IndustrialLandingHeader } from '@/features/landing/components/industrial/landing-header';
import { LAYOUT_PRIVACY_ROUTE, LAYOUT_TERMS_ROUTE } from '@/features/layout/constants/routes';
import type { LocaleLayoutPropsWithParams } from '@/features/layout/types';

/**
 * PublicLayout - Shared Layout for Public Routes
 *
 * Provides a consistent layout structure for all public pages including
 * landing page and authentication pages (login, signup, password reset).
 *
 * Features:
 * - Background grid pattern for visual interest
 * - Gradient overlay for reduced brightness and better readability
 * - Responsive header and footer
 * - Flexible main content area that grows to fill available space
 * - Optimized for both full-width content (landing) and centered forms (auth)
 * - Cookie consent banner shown to first-time visitors
 *
 * Visual Design:
 * - Grid pattern with subtle primary color tint
 * - Linear gradient overlay from transparent to background color
 * - Minimum viewport height with flexible overflow handling
 * - Z-index layering: background (0) -> gradient (0) -> header/footer/content (10)
 *
 * Child Pages:
 * - Landing page: Full-width hero sections without container
 * - Auth pages: Centered containers with consistent padding (container mx-auto px-4 py-8 md:py-12)
 * - Each page implements its own container structure for maximum flexibility
 *
 * Route Group: (public)
 * Protected: No authentication required
 * Middleware: Redirects authenticated users from /login and /signup to /dashboard
 *
 * @param children - Page content to render within the layout
 *
 * @example
 * // This layout wraps pages like:
 * // - /[locale] (landing page)
 * // - /[locale]/login
 * // - /[locale]/signup
 * // - /[locale]/reset-password
 * // - /[locale]/terms-and-conditions
 * // - /[locale]/privacy-policy
 * // - /[locale]/cookies
 */
export default async function PublicLayout({ children }: LocaleLayoutPropsWithParams) {
    return (
        <>

            {/* Background Pattern Layer - Subtle grid pattern with primary color tint */}
            <div className="absolute inset-0 bg-grid-pattern mask-radial-from-20% mask-radial-to-80% pointer-events-none" />

            {/* Gradient Overlay Layer - Reduces brightness for better contrast and readability */}
            {/* <div className="absolute inset-0 bg-linear-to-b from-transparent via-background/50 to-card" /> */}

            {/* Header - Fixed at top with navigation and branding */}
            <IndustrialLandingHeader />

            {/* Main Content Area - Flexible container that grows to fill space */}
            {/* Note: Individual pages implement their own container structure */}
            {/* - Landing page: full-width sections */}
            {/* - Auth pages: centered containers with consistent padding */}
            <main className="grow flex items-center justify-center z-1">
                {children}
            </main>

            {/* Footer - Fixed at bottom with links and copyright */}
            <IndustrialLandingFooter />

            {/* Cookie consent banner — shown on first visit, dismissed via localStorage */}
            <CookiePanel
                privacyHref={LAYOUT_PRIVACY_ROUTE}
                termsHref={LAYOUT_TERMS_ROUTE}
            />

        </>
    );
}
