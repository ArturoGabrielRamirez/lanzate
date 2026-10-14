import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';

type SystemContent = IndustrialLandingContent['system'];

export function SystemSection({ system }: { system: SystemContent }) {
  return (
    <SectionShell id="sistema" eyebrow={system.eyebrow}>
      <Reveal className="max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{system.title}</h2>
        <p className="mt-3 text-muted-foreground">{system.subtitle}</p>
      </Reveal>

      <Reveal delay={0.1} className="mt-8 flex flex-wrap gap-2">
        {system.modules.map((module) => (
          <span
            key={module}
            className="border border-border bg-muted px-3 py-1.5 font-mono text-xs uppercase tracking-wide text-muted-foreground"
          >
            {module}
          </span>
        ))}
      </Reveal>
    </SectionShell>
  );
}
