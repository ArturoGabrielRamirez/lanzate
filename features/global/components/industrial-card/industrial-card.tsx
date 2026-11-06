import { GrainOverlay } from "@/features/global/components/grain-overlay"
import { cn } from "@/features/shadcn/utils/cn"

import type { ComponentPropsWithoutRef, ReactNode } from "react"

interface IndustrialCardProps extends Omit<ComponentPropsWithoutRef<"div">, "className" | "rev"> {
  children: ReactNode
  /** Left side of the mono data-plate strip — a short label (e.g. "STORE — 01"). */
  tag?: ReactNode
  /** Right side of the mono data-plate strip — a short meta value (e.g. a date). */
  rev?: ReactNode
  /** Adds a primary-tinted border on hover. */
  hover?: boolean
  /** Adds cursor-pointer + press feedback, for cards that are themselves a single click target. */
  interactive?: boolean
  /** Lays the film-grain texture over the card, as on the BaseCard surfaces (see GrainOverlay). */
  grainy?: boolean
  className?: string
  contentClassName?: string
}

/**
 * Card-scale version of the BlueprintFrame motif: corner registration marks
 * plus a mono tag/rev data-plate strip, for grids of individual cards
 * instead of a whole page sheet. Square corners, flat border, bg-card —
 * no rounded/shadow treatment, matching the industrial/technical system.
 */
export function IndustrialCard({
  children,
  tag,
  rev,
  hover,
  interactive,
  grainy,
  className,
  contentClassName,
  ...props
}: IndustrialCardProps) {
  return (
    <div
      className={cn(
        "relative flex flex-col overflow-hidden border border-border bg-card transition-colors",
        hover && "hover:border-primary/40",
        interactive && "cursor-pointer select-none active:scale-[0.98]",
        className,
      )}
      {...props}
    >
      {grainy && <GrainOverlay />}
      <span aria-hidden="true" className="absolute -top-px -left-px z-10 h-2 w-2 border-t border-l border-primary/60" />
      <span aria-hidden="true" className="absolute -top-px -right-px z-10 h-2 w-2 border-t border-r border-primary/60" />
      <span aria-hidden="true" className="absolute -bottom-px -left-px z-10 h-2 w-2 border-b border-l border-primary/60" />
      <span aria-hidden="true" className="absolute -bottom-px -right-px z-10 h-2 w-2 border-b border-r border-primary/60" />

      {(tag || rev) && (
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5 font-mono text-[10px] tracking-wide text-muted-foreground">
          <span className="min-w-0 truncate">{tag}</span>
          {rev && <span className="shrink-0 pl-2">{rev}</span>}
        </div>
      )}

      <div className={cn("relative flex flex-1 flex-col overflow-hidden", contentClassName)}>{children}</div>
    </div>
  )
}
