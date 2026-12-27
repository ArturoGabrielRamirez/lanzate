import { Mail } from 'lucide-react';

import { Text } from '@/features/global/components/typography/text/text';
import ContactImg from '@/features/landing/assets/contact.svg';
import { ContactForm } from '@/features/landing/components/contact-form';
import { Exhibit } from '@/features/landing/components/industrial/exhibit';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

export function ContactSection({ contact }: { contact: IndustrialLandingContent['contact'] }) {
  return (
    <SectionShell id="contacto" eyebrow={contact.eyebrow} last>
      <div className="grid gap-10 md:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-6">
          <Reveal>
            <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">
              {contact.titleBefore}
              {contact.titleBefore ? ' ' : ''}
              <span className="text-primary">{contact.titleHighlight}</span>
              {contact.titleAfter ? ' ' : ''}
              {contact.titleAfter}
            </h2>
            <Text size="inherit" tone="muted" className="mt-3 max-w-sm">{contact.subtitle}</Text>

            <div className="mt-8 flex items-center gap-2 border-t border-border pt-6 font-mono text-sm text-foreground">
              <Mail className="h-4 w-4 text-primary" />
              {contact.overlaySubtitle}
            </div>
          </Reveal>

          <Reveal delay={0.1} className="hidden md:block">
            <Exhibit src={ContactImg} alt="" caption={contact.figureCaption} />
          </Reveal>
        </div>

        <Reveal delay={0.15} className="border border-border bg-muted p-6">
          <h3 className="text-lg font-semibold text-foreground">{contact.formTitle}</h3>
          <Text size="xs" className="mt-1">{contact.formDescription}</Text>
          <ContactForm className="mt-6" />
        </Reveal>
      </div>
    </SectionShell>
  );
}
