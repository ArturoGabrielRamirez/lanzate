import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getTranslations } from "next-intl/server";

import { AUTH_DASHBOARD_ROUTE } from '@/features/auth/constants';
import { Button } from "@/features/global/components/button/button";
import { Container } from "@/features/global/components/container";
import { HeroText } from "@/features/global/components/typography/hero-text/hero-text";
import { Typography } from "@/features/global/components/typography/typography/typography";
import HeroImage from '@/features/landing/assets/hero-section.svg';
import { LANDING_FEATURES_ANCHOR } from '@/features/landing/constants/landing.constants';

async function HeroSection({ locale }: { locale: string }) {
  const t = await getTranslations({ locale });

  return (
    <Container as="section" innerClassName="md:grid md:grid-cols-2 items-end" className="w-full">
      {/* Left side - Text content */}
      <div className="flex flex-1 flex-col gap-8 text-center md:text-left">
        <div className="flex flex-col gap-4 max-w-lg">
          <HeroText size="lg" as="h2" className="leading-tight text-foreground md:text-5xl lg:text-7xl">
            {t('hero.titleBefore')}{' '}
            <span className="text-primary">{t('hero.titleHighlight')}</span>{' '}
            {t('hero.titleAfter')}
          </HeroText>

          <Typography variant="lead">
            {t('hero.subtitle')}
          </Typography>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Button size="lg" variant="default" canGlow endIcon={<ArrowRight />}>
            <Link href={AUTH_DASHBOARD_ROUTE}>
              {t('hero.cta.primary')}
            </Link>
          </Button>

          <Button size="lg" asChild variant="outline">
            <Link href={LANDING_FEATURES_ANCHOR}>
              {t('hero.cta.secondary')}
            </Link>
          </Button>
        </div>
      </div>

      {/* Right side - Illustration */}
      <figure aria-hidden="true" className="hidden md:flex md:flex-1 md:items-center md:justify-end relative grow h-full aspect-560/560 justify-self-end w-full max-w-160 max-h-160">
        <Image
          src={HeroImage}
          alt=""
          fill
          priority
        />
        {/* Decorative elements */}
        <div className="absolute left-10 top-10 h-20 w-20 rounded-full bg-primary/50 blur-xl opacity-30" />
        <div className="absolute bottom-10 right-10 h-32 w-32 rounded-full bg-primary/50 blur-2xl opacity-20" />
      </figure>
    </Container>
  );
}

export { HeroSection };