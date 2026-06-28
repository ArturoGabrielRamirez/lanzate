import { redirect } from 'next/navigation';

import { requireAuth } from '@/features/auth/utils';
import type { AppLayoutPropsWithParams, LocaleParams } from '@/features/layout/types';

export default async function LegalLayout({ children, params }: AppLayoutPropsWithParams<LocaleParams>) {
  const { locale } = await params;
  await requireAuth().catch(() => {
    redirect(`/${locale}/login`);
  });
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-8">
      {children}
    </main>
  );
}
