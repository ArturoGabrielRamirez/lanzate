import { Text } from '@/features/global/components/typography/text/text';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { SystemSectionProps } from '@/features/landing/types/industrial-landing.types';

export function SystemSection({ system }: SystemSectionProps) {
  return (
    <SectionShell id="sistema" eyebrow={system.eyebrow}>
      <Reveal className="max-w-2xl">
        <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">{system.title}</h2>
        <Text size="inherit" tone="muted" className="mt-3">{system.subtitle}</Text>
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
