
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { cn } from '@/features/shadcn/utils/cn';

import type { ReactNode } from 'react';

interface SectionShellProps {
  id: string;
  eyebrow: string;
  children: ReactNode;
  className?: string;
  last?: boolean;
}

/** Shared section padding, horizontal rule, and eyebrow index label for every panel on the sheet. */
export function SectionShell({ id, eyebrow, children, className, last }: SectionShellProps) {
  return (
    <section
      id={id}
      className={cn(
        'relative scroll-mt-20 border-b border-border px-4 py-16 md:px-10 md:py-24 lg:px-16',
        last && 'border-b-0',
        className,
      )}
    >
      <Reveal y={12} className="mb-6 font-mono text-xs tracking-wide text-primary/80">
        {eyebrow}
      </Reveal>
      {children}
    </section>
  );
}
