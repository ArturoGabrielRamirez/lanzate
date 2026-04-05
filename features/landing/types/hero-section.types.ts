import type { StaticImageData } from 'next/image';

export interface SectionContent {
  id: 'hero' | 'features' | 'about' | 'contact';
  titleBefore: string;
  titleHighlight: string;
  titleAfter: string;
  subtitle: string;
  image: StaticImageData;
  overlay: {
    title: string;
    subtitle: string;
  };
}

export interface HeroSectionClientProps {
  sections: SectionContent[];
  primaryCta: string;
  secondaryCta: string;
  comingSoon: string;
}
