
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { cn } from '@/features/shadcn/utils/cn';

import type { ReactNode } from 'react';

interface SectionShellProps {
  id: string;
  eyebrow: string;
  children: ReactNode;
  className?: string;
  last?: boolean;
  /** Stretches the section (and wraps children in a flex-1 column) to fill a fillHeight BlueprintFrame instead of sizing to content. */
  fillHeight?: boolean;
}

/** Shared section padding, horizontal rule, and eyebrow index label for every panel on the sheet. */
export function SectionShell({ id, eyebrow, children, className, last, fillHeight }: SectionShellProps) {
  return (
    <section
      id={id}
      className={cn(
        'relative scroll-mt-20 border-b border-border px-4 py-16 md:px-10 md:py-24 lg:px-16',
        last && 'border-b-0',
        fillHeight && 'flex flex-1 flex-col',
        className,
      )}
    >
      <Reveal y={12} className="mb-6 font-mono text-xs tracking-wide text-primary/80">
        {eyebrow}
      </Reveal>
      {fillHeight ? <div className="flex min-h-0 flex-1 flex-col">{children}</div> : children}
    </section>
  );
}
