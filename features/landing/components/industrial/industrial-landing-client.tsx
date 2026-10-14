'use client';

import { MotionConfig } from 'motion/react';

import { BenefitsSection } from '@/features/landing/components/industrial/benefits-section';
import { BlueprintFrame } from '@/features/landing/components/industrial/blueprint-frame';
import { ContactSection } from '@/features/landing/components/industrial/contact-section';
import { FlowSection } from '@/features/landing/components/industrial/flow-section';
import { HeroPanel } from '@/features/landing/components/industrial/hero-panel';
import { IntelligenceSection } from '@/features/landing/components/industrial/intelligence-section';
import { SystemSection } from '@/features/landing/components/industrial/system-section';
import { TaglineSection } from '@/features/landing/components/industrial/tagline-section';
import { TeamSection } from '@/features/landing/components/industrial/team-section';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

export function IndustrialLandingClient({ content }: { content: IndustrialLandingContent }) {
  return (
    <MotionConfig reducedMotion="user">
      <div
        aria-hidden="true"
        className="scroll-progress-rule fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-primary"
      />

      <div className="w-full self-stretch">
        <BlueprintFrame tag={content.frame.tag} rev={content.frame.rev}>
          <HeroPanel hero={content.hero} />
          <TaglineSection
            eyebrow={content.tagline.eyebrow}
            line1={content.tagline.line1}
            line2={content.tagline.line2}
            figureCaption={content.tagline.figureCaption}
          />
          <IntelligenceSection intelligence={content.intelligence} />
          <SystemSection system={content.system} />
          <BenefitsSection benefits={content.benefits} />
          <FlowSection flow={content.flow} />
          <TeamSection team={content.team} />
          <ContactSection contact={content.contact} />
        </BlueprintFrame>
      </div>
    </MotionConfig>
  );
}
