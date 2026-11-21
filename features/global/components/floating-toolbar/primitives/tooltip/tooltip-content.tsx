"use client"

import { TooltipArrow, TooltipContent as TooltipContentPart } from "@ui-sdk/react/tooltip"

import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import type { TooltipContentProps } from "@/features/global/components/floating-toolbar/primitives/tooltip/tooltip.types"
import { tooltipArrowClasses, tooltipContentClasses } from "@/features/global/components/floating-toolbar/primitives/tooltip/tooltip.variants"

export function TooltipContent({ className, sideOffset = 6, arrow = true, children, ...props }: TooltipContentProps) {
  return (
    <TooltipContentPart sideOffset={sideOffset} className={cn(tooltipContentClasses, className)} {...props}>
      {children}
      {arrow && <TooltipArrow className={tooltipArrowClasses} />}
    </TooltipContentPart>
  )
}
