import { getTranslations } from 'next-intl/server';

import { IndustrialLanding } from '@/features/landing/components';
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
  return <IndustrialLanding locale={locale} />
}

export default HomePage;
