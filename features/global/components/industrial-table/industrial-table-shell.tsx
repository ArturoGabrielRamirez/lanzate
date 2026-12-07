import { RAISED_SURFACE_CLASSNAME } from "@/features/global/components/industrial-card/industrial-card-variants"
import { cn } from "@/features/shadcn/utils/cn"

import type { ReactNode } from "react"

interface IndustrialTableShellProps {
  children: ReactNode
  /** `raised` is the detail-page card surface (tinted in light mode), the same as IndustrialCard tone="raised". */
  tone?: "default" | "raised"
  className?: string
}

/**
 * Flat bordered frame with corner registration marks — the same chrome as
 * IndustrialCard, scaled up to wrap a whole table (header row + body rows)
 * instead of a single card. Children own their own internal dividers
 * (header bottom border, row divide-y); this shell only supplies the outer
 * frame.
 */
export function IndustrialTableShell({ children, tone = "default", className }: IndustrialTableShellProps) {
  return (
    <div className={cn("relative border", tone === "raised" ? RAISED_SURFACE_CLASSNAME : "border-border bg-card", className)}>
      <span aria-hidden="true" className="absolute -top-px -left-px z-10 h-2 w-2 border-t border-l border-primary/60" />
      <span aria-hidden="true" className="absolute -top-px -right-px z-10 h-2 w-2 border-t border-r border-primary/60" />
      <span aria-hidden="true" className="absolute -bottom-px -left-px z-10 h-2 w-2 border-b border-l border-primary/60" />
      <span aria-hidden="true" className="absolute -bottom-px -right-px z-10 h-2 w-2 border-b border-r border-primary/60" />
      {children}
    </div>
  )
}
