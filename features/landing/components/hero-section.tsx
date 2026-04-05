import { getTranslations } from 'next-intl/server';

import AboutImage from '@/features/landing/assets/about-section.svg';
import ContactImage from '@/features/landing/assets/contact-section.svg';
import FeaturesImage from '@/features/landing/assets/features-section.svg';
import HeroImage from '@/features/landing/assets/hero-section.svg';
import { HeroSectionClient } from '@/features/landing/components/hero-section-client';
import type { SectionContent } from '@/features/landing/types/hero-section.types';

import type { StaticImageData } from 'next/image';

async function HeroSection({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });

  const sections: SectionContent[] = [
    {
      id: 'hero',
      titleBefore: t('hero.titleBefore'),
      titleHighlight: t('hero.titleHighlight'),
      titleAfter: t('hero.titleAfter'),
      subtitle: t('hero.subtitle'),
      image: HeroImage as StaticImageData,
      overlay: {
        title: t('sections.hero.overlay.title'),
        subtitle: t('sections.hero.overlay.subtitle'),
      },
    },
    {
      id: 'features',
      titleBefore: t('sections.features.titleBefore'),
      titleHighlight: t('sections.features.titleHighlight'),
      titleAfter: t('sections.features.titleAfter'),
      subtitle: t('sections.features.subtitle'),
      image: FeaturesImage as StaticImageData,
      overlay: {
        title: t('sections.features.overlay.title'),
        subtitle: t('sections.features.overlay.subtitle'),
      },
    },
    {
      id: 'about',
      titleBefore: t('sections.about.titleBefore'),
      titleHighlight: t('sections.about.titleHighlight'),
      titleAfter: t('sections.about.titleAfter'),
      subtitle: t('sections.about.subtitle'),
      image: AboutImage as StaticImageData,
      overlay: {
        title: t('sections.about.overlay.title'),
        subtitle: t('sections.about.overlay.subtitle'),
      },
    },
    {
      id: 'contact',
      titleBefore: t('sections.contact.titleBefore'),
      titleHighlight: t('sections.contact.titleHighlight'),
      titleAfter: t('sections.contact.titleAfter'),
      subtitle: t('sections.contact.subtitle'),
      image: ContactImage as StaticImageData,
      overlay: {
        title: t('sections.contact.overlay.title'),
        subtitle: t('sections.contact.overlay.subtitle'),
      },
    },
  ];

  return (
    <HeroSectionClient
      sections={sections}
      primaryCta={t('hero.cta.primary')}
      secondaryCta={t('hero.cta.secondary')}
      comingSoon={t('nav.comingSoon')}
    />
  );
}

export { HeroSection };
