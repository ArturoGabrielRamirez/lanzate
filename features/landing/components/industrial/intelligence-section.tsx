import { Sparkles } from 'lucide-react';

import { WhatsAppIcon } from '@/features/global/components/icons/whatsapp-icon';
import { Text } from '@/features/global/components/typography/text/text';
import { ChatPreview } from '@/features/landing/components/industrial/chat-preview';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

export function IntelligenceSection({ intelligence }: { intelligence: IndustrialLandingContent['intelligence'] }) {
  return (
    <SectionShell id="navi" eyebrow={intelligence.eyebrow}>
      <Reveal className="mb-12 max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{intelligence.title}</h2>
        <Text size="inherit" tone="muted" className="mt-3">{intelligence.subtitle}</Text>
      </Reveal>

      <div className="grid gap-6 md:grid-cols-2">
        <Reveal className="flex flex-col gap-4 border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            {intelligence.navi.label}
          </div>
          <Text size="xs">{intelligence.navi.description}</Text>
          <ChatPreview exchanges={intelligence.navi.demos} />
        </Reveal>

        <Reveal delay={0.1} className="flex flex-col gap-4 border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-primary">
            <WhatsAppIcon className="h-3.5 w-3.5" />
            {intelligence.whatsapp.label}
          </div>
          <Text size="xs">{intelligence.whatsapp.description}</Text>
          <ChatPreview exchanges={intelligence.whatsapp.demos} />
        </Reveal>
      </div>
    </SectionShell>
  );
}
