import { PrivateShell } from '@/features/layout/components/private-shell';
import type { AppLayoutPropsWithParams, LocaleParams } from '@/features/layout/types';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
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

  return <PrivateShell locale={locale}>{children}</PrivateShell>;
}
