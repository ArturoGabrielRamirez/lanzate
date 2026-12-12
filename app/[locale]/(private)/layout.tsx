import { PrivateShell } from '@/features/layout/components/private-shell';
import type { AppLayoutPropsWithParams, LocaleParams } from '@/features/layout/types';
import { InstallPromptCapture } from '@/features/offline/components/install-prompt-capture';

import type { Metadata, Viewport } from 'next';

/**
 * Only the private area announces the web app manifest (the installable app); the root layout is shared with
 * the public storefront and must not link it. `theme_color` matches `--brand` (see `app/manifest.webmanifest/route.ts`).
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Lanzate', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#F96C4A',
};

/**
 * Private Layout
 *
 * Layout for authenticated private routes (dashboard, stores, profile, new-sale).
 * All the behavior lives in PrivateShell so the 404 for unmatched URLs can reuse it.
 */
export default async function PrivateLayout({
  children,
  params,
}: AppLayoutPropsWithParams<LocaleParams>) {
  const { locale } = await params;

  return (
    <>
      <InstallPromptCapture />
      <PrivateShell locale={locale}>{children}</PrivateShell>
    </>
  );
}
