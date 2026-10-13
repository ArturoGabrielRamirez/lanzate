import { Sparkles } from 'lucide-react';

import { ChatPreview } from '@/features/landing/components/industrial/chat-preview';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';
import { WhatsAppIcon } from '@/features/storefront/components/whatsapp-icon';

export function IntelligenceSection({ intelligence }: { intelligence: IndustrialLandingContent['intelligence'] }) {
  return (
    <SectionShell id="navi" eyebrow={intelligence.eyebrow}>
      <Reveal className="mb-12 max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{intelligence.title}</h2>
        <p className="mt-3 text-muted-foreground">{intelligence.subtitle}</p>
      </Reveal>

      <div className="grid gap-6 md:grid-cols-2">
        <Reveal className="flex flex-col gap-4 border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            {intelligence.navi.label}
          </div>
          <p className="text-sm text-muted-foreground">{intelligence.navi.description}</p>
          <ChatPreview userMessage={intelligence.navi.demo.user} replyMessage={intelligence.navi.demo.reply} />
        </Reveal>

        <Reveal delay={0.1} className="flex flex-col gap-4 border border-border bg-card p-6">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wide text-primary">
            <WhatsAppIcon className="h-3.5 w-3.5" />
            {intelligence.whatsapp.label}
          </div>
          <p className="text-sm text-muted-foreground">{intelligence.whatsapp.description}</p>
          <ChatPreview userMessage={intelligence.whatsapp.demo.user} replyMessage={intelligence.whatsapp.demo.reply} />
        </Reveal>
      </div>
    </SectionShell>
  );
}
