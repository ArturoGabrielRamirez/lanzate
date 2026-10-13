import { cn } from '@/features/shadcn/utils/cn';

import type { ReactNode } from 'react';

interface BlueprintFrameProps {
  children: ReactNode;
  tag: string;
  rev: string;
  /** Stretches the sheet to the full height of its container instead of sizing to content — for short pages that should still reach the footer with no gap. */
  fillHeight?: boolean;
}

/**
 * Wraps the whole long-scroll page in a single technical-drawing frame:
 * thin vertical rules at the content edges, corner registration marks,
 * and a sheet tag / revision readout along the top edge.
 */
export function BlueprintFrame({ children, tag, rev, fillHeight }: BlueprintFrameProps) {
  return (
    <div className={cn('relative w-full self-stretch', fillHeight && 'flex h-full flex-col')}>
      <div className={cn('relative mx-auto w-full max-w-[1280px] border border-border bg-card', fillHeight && 'flex flex-1 flex-col')}>
        <span aria-hidden="true" className="absolute -top-px -left-px z-10 h-3 w-3 border-t border-l border-primary/60" />
        <span aria-hidden="true" className="absolute -top-px -right-px z-10 h-3 w-3 border-t border-r border-primary/60" />
        <span aria-hidden="true" className="absolute -bottom-px -left-px z-10 h-3 w-3 border-b border-l border-primary/60" />
        <span aria-hidden="true" className="absolute -bottom-px -right-px z-10 h-3 w-3 border-b border-r border-primary/60" />

        <div className="hidden items-center justify-between border-b border-border px-4 py-1.5 font-mono text-[11px] tracking-wide text-muted-foreground md:flex md:px-10 lg:px-16">
          <span>{tag}</span>
          <span>{rev}</span>
        </div>

        {children}
      </div>
    </div>
  );
}
