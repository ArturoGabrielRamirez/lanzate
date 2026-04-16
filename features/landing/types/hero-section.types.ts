import type { StaticImageData } from 'next/image';
import type React from 'react';

export interface SectionContent {
  id: 'hero' | 'features' | 'about' | 'contact';
  titleBefore: string;
  titleHighlight: string;
  titleAfter: string;
  subtitle: string;
  image: StaticImageData;
  content?: React.ReactNode;
  imageWithContent?: boolean;
  overlay: {
    title: string;
    subtitle: string;
    body?: string;
    action?: React.ReactNode;
  };
}

export interface HeroSectionClientProps {
  sections: SectionContent[];
  primaryCta: string;
  secondaryCta: string;
  comingSoon: string;
}
