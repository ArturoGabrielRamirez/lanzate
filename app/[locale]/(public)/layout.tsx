import { PublicShell } from '@/features/layout/components/public-shell';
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
 * - Flexible main content area that grows to fill available space, stretching
 *   its single child to the full height between header and footer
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
export default function PublicLayout({ children }: LocaleLayoutPropsWithParams) {
  return <PublicShell>{children}</PublicShell>;
}
