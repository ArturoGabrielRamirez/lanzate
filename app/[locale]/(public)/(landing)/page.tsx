import { HeroSection } from '@/features/landing/components';
import type { LocaleLayoutPropsWithParams } from '@/features/layout/types';

async function HomePage({ params }: LocaleLayoutPropsWithParams) {
  const { locale } = await params;
  return <HeroSection locale={locale} />
}

export default HomePage;