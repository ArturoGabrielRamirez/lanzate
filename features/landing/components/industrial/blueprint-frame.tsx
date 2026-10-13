import { cn } from '@/features/shadcn/utils/cn';

import type { ReactNode } from 'react';

interface BlueprintFrameProps {
  children: ReactNode;
  tag: ReactNode;
  rev: ReactNode;
  /** Stretches the sheet to the full height of its container instead of sizing to content — for short pages that should still reach the footer with no gap. */
  fillHeight?: boolean;
  /** Uses the app's wide `container` breakpoints (same width as PrivateHeader) instead of the public sheet's fixed max-w-[1280px] — for private/admin pages that need their sheet to align with the wider private header above it. */
  wide?: boolean;
  /** Keeps the tag/rev bar at a constant px-4 instead of the sheet's responsive px-4 md:px-10 lg:px-16 gutter — for pages (like the dashboard) whose own content stays at a fixed px-4 and shouldn't widen at larger breakpoints. */
  fixedPadding?: boolean;
  className?: string;
}

/**
 * Wraps the whole long-scroll page in a single technical-drawing frame:
 * thin vertical rules at the content edges, corner registration marks,
 * and a sheet tag / revision readout along the top edge.
 */
export function BlueprintFrame({ children, tag, rev, fillHeight, wide, fixedPadding , className }: BlueprintFrameProps) {
  return (
    <div className={cn('relative w-full self-stretch', fillHeight && 'flex h-full flex-col flex-grow')}>
      <div
        className={cn(
          'relative mx-auto w-full border border-border bg-card',
          wide ? 'container' : 'max-w-[1280px]',
          fillHeight && 'flex flex-1 flex-col',
          className,
        )}
      >
        <span aria-hidden="true" className="absolute -top-px -left-px z-10 h-3 w-3 border-t border-l border-primary/60" />
        <span aria-hidden="true" className="absolute -top-px -right-px z-10 h-3 w-3 border-t border-r border-primary/60" />
        <span aria-hidden="true" className="absolute -bottom-px -left-px z-10 h-3 w-3 border-b border-l border-primary/60" />
        <span aria-hidden="true" className="absolute -bottom-px -right-px z-10 h-3 w-3 border-b border-r border-primary/60" />

        <div
          className={cn(
            'hidden items-center justify-between border-b border-border px-4 py-1.5 font-mono text-[11px] tracking-wide text-muted-foreground md:flex',
            !fixedPadding && 'md:px-10 lg:px-16',
          )}
        >
          <div className="flex min-w-0 shrink items-center gap-2 truncate">{tag}</div>
          <div className="flex shrink-0 items-center gap-2">{rev}</div>
        </div>

        {children}
      </div>
    </div>
  );
}
