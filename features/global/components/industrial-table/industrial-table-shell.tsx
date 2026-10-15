import { cn } from "@/features/shadcn/utils/cn"

import type { ReactNode } from "react"

interface IndustrialTableShellProps {
  children: ReactNode
  className?: string
}

/**
 * Flat bordered frame with corner registration marks — the same chrome as
 * IndustrialCard, scaled up to wrap a whole table (header row + body rows)
 * instead of a single card. Children own their own internal dividers
 * (header bottom border, row divide-y); this shell only supplies the outer
 * frame.
 */
export function IndustrialTableShell({ children, className }: IndustrialTableShellProps) {
  return (
    <div className={cn("relative border border-border bg-card", className)}>
      <span aria-hidden="true" className="absolute -top-px -left-px z-10 h-2 w-2 border-t border-l border-primary/60" />
      <span aria-hidden="true" className="absolute -top-px -right-px z-10 h-2 w-2 border-t border-r border-primary/60" />
      <span aria-hidden="true" className="absolute -bottom-px -left-px z-10 h-2 w-2 border-b border-l border-primary/60" />
      <span aria-hidden="true" className="absolute -bottom-px -right-px z-10 h-2 w-2 border-b border-r border-primary/60" />
      {children}
    </div>
  )
}
