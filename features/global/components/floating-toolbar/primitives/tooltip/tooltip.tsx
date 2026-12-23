"use client"

import { Tooltip as TooltipRoot } from "@ui-sdk/react/tooltip"

import type { TooltipProps } from "@/features/global/components/floating-toolbar/primitives/tooltip/tooltip.types"

export function Tooltip({ delay = 0, ...props }: TooltipProps) {
  return <TooltipRoot delay={delay} {...props} />
}
