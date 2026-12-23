import { redirect } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import type { AppLayoutPropsWithParams, LocaleParams } from '@/features/layout/types';

export default async function LegalLayout({ children, params }: AppLayoutPropsWithParams<LocaleParams>) {
  const { locale } = await params;
  await requireAuth().catch(() => {
    redirect(`/${locale}/login`);
  });
  return (
    <main className="min-h-dvh flex flex-col items-stretch md:items-center justify-center md:px-4 md:py-8">
      {children}
    </main>
  );
}
