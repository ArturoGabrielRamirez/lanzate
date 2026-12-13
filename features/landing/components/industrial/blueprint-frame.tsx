import type { BlueprintFrameProps } from '@/features/landing/types/industrial-landing.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Wraps the whole long-scroll page in a single technical-drawing frame:
 * thin vertical rules at the content edges, corner registration marks,
 * and a sheet tag / revision readout along the top edge.
 */
export function BlueprintFrame({ children, tag, rev, fillHeight, wide, fixedPadding, showBarOnMobile, barClassName, className }: BlueprintFrameProps) {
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

        {/* No tag and no rev (the POS draws its own bar): no empty strip */}
        {(tag || rev) && (
        <div
          className={cn(
            'items-center justify-between gap-3 border-b border-border px-4 py-1.5 font-mono text-[11px] tracking-wide text-muted-foreground md:flex',
            showBarOnMobile ? 'flex' : 'hidden',
            !fixedPadding && 'md:px-10 lg:px-16',
            barClassName,
          )}
        >
          <div className="flex min-w-0 shrink items-center gap-2 truncate">{tag}</div>
          <div className="flex shrink-0 items-center gap-2">{rev}</div>
        </div>
        )}

        {children}
      </div>
    </div>
  );
}
