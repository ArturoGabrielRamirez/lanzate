/**
 * Root layout - redirects to locale-specific layout.
 *
 * This file exists only to satisfy Next.js App Router requirements.
 * The actual layout logic is in app/[locale]/layout.tsx.
 *
 * The middleware (proxy.ts) will handle redirecting users to the
 * appropriate locale-specific route (e.g., /es or /en).
 */
import type { AppLayoutProps } from '@/features/layout/types'

// html/body live here to satisfy Next.js 15 root layout requirement.
// lang and body classes are applied by app/[locale]/layout.tsx via suppressHydrationWarning.
export default function RootLayout({ children }: AppLayoutProps) {
  return (
    <html suppressHydrationWarning>
      <body suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
