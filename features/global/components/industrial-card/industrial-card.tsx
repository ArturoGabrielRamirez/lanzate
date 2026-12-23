import { GrainOverlay } from "@/features/global/components/grain-overlay"
import {
  industrialCardHeaderVariants,
  industrialCardTagVariants,
  industrialCardVariants,
} from "@/features/global/components/industrial-card/industrial-card-variants"
import { cn } from "@/features/shadcn/utils/cn"

import type { ComponentPropsWithoutRef, ReactNode } from "react"

interface IndustrialCardProps extends Omit<ComponentPropsWithoutRef<"div">, "className" | "rev"> {
  children: ReactNode
  /** Left side of the mono data-plate strip — a short label (e.g. "STORE — 01"). */
  tag?: ReactNode
  /** Right side of the mono data-plate strip — a short meta value (e.g. a date). */
  rev?: ReactNode
  /** `raised` lifts the card off the page background (detail pages) and tints the header strip. */
  tone?: "default" | "raised" | "info" | "warning"
  /** Right side of the strip for buttons or a pencil. Shown next to `rev`. */
  action?: ReactNode
  /**
   * The strip's height. `auto` (default): as tall as its content. `control`: fixed 32px, so cards
   * side by side match whether or not one carries an `xs` button in `action`.
   */
  headerSize?: "auto" | "control"
  /** Bottom area, separated by a border (e.g. a "see all" button). */
  footer?: ReactNode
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
  tone,
  action,
  headerSize,
  footer,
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
        industrialCardVariants({ tone }),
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

      {(tag || rev || action) && (
        <div className={industrialCardHeaderVariants({ tone, size: headerSize })}>
          <span className={industrialCardTagVariants({ tone })}>{tag}</span>
          {(rev || action) && (
            <span className="flex shrink-0 items-center gap-2 pl-2">
              {rev}
              {action}
            </span>
          )}
        </div>
      )}

      <div className={cn("relative flex flex-1 flex-col overflow-hidden", contentClassName)}>{children}</div>

      {footer && <div data-slot="industrial-card-footer" className="relative border-t border-border">{footer}</div>}
    </div>
  )
}
