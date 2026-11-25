import { getTranslations } from 'next-intl/server';

import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import ContactImage from '@/features/landing/assets/contact.svg';
import FeaturesImage from '@/features/landing/assets/features-section.svg';
import GoodTeam from '@/features/landing/assets/good-team.svg';
import HeroImage from '@/features/landing/assets/hero-section.svg';
import { ContactForm } from '@/features/landing/components/contact-form';
import { ContactFormDialog } from '@/features/landing/components/contact-form-dialog';
import { FeaturesGrid } from '@/features/landing/components/features-grid';
import { HeroSectionClient } from '@/features/landing/components/hero-section-client';
import type { FeatureItem } from '@/features/landing/types/features-grid.types';
import type { SectionContent } from '@/features/landing/types/hero-section.types';

import type { StaticImageData } from 'next/image';


async function HeroSection({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });

  const featureItems: FeatureItem[] = [
    { id: 'barcode', title: t('sections.features.items.barcode.title'), description: t('sections.features.items.barcode.description') },
    { id: 'allinone', title: t('sections.features.items.allinone.title'), description: t('sections.features.items.allinone.description') },
    { id: 'domain', title: t('sections.features.items.domain.title'), description: t('sections.features.items.domain.description') },
    { id: 'speed', title: t('sections.features.items.speed.title'), description: t('sections.features.items.speed.description') },
  ];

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
      content: <FeaturesGrid items={featureItems} />,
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
      image: GoodTeam as StaticImageData,
      overlay: {
        title: t('sections.about.overlay.title'),
        subtitle: t('sections.about.overlay.subtitle'),
        body: t('sections.about.overlay.body'),
      },
    },
    {
      id: 'contact',
      titleBefore: t('sections.contact.titleBefore'),
      titleHighlight: t('sections.contact.titleHighlight'),
      titleAfter: t('sections.contact.titleAfter'),
      subtitle: t('sections.contact.subtitle'),
      image: ContactImage as StaticImageData,
      imageWithContent: true,
      content: (
        <div className='w-full md:flex flex-col gap-4 hidden '>
          <div>
            <Title>{t('sections.contact.form.title')}</Title>
            <Typography variant='muted'>{t('sections.contact.form.description')}</Typography>
          </div>
          <ContactForm className="w-full pr-10 pl-1" />
        </div>
      ),
      overlay: {
        title: t('sections.contact.overlay.title'),
        subtitle: t('sections.contact.overlay.subtitle'),
        action: <ContactFormDialog ctaLabel={t('sections.contact.form.cta')} dialogTitle={t('sections.contact.overlay.title')} dialogDescription={t('sections.contact.overlay.subtitle')} />,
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
