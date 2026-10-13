/**
 * Previous landing page implementation, kept for reference.
 * Renamed out of `page.tsx` so Next.js no longer routes to it — see page.tsx
 * for the current "industrial-técnica" implementation.
 */
import { getTranslations } from 'next-intl/server';

import { HeroSection } from '@/features/landing/components';
import type { LocaleLayoutPropsWithParams } from '@/features/layout/types';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('landing.meta');
  return {
    title: t('title'),
    description: t('description'),
  };
}

async function HomePage({ params }: LocaleLayoutPropsWithParams) {
  const { locale } = await params;
  return <HeroSection locale={locale} />
}

export default HomePage;
