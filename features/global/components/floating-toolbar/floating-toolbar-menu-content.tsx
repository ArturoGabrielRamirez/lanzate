"use client"

import { MenuContent } from "@ui-sdk/react/menu"
import { use, useMemo } from "react"


import { FloatingToolbarContext, FloatingToolbarMenuContentContext } from "@/features/global/components/floating-toolbar/floating-toolbar.constants"
import type { FloatingToolbarMenuContentProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"
import { floatingToolbarMenuContentClasses, floatingToolbarPanelCounterClasses } from "@/features/global/components/floating-toolbar/floating-toolbar.variants"
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"

export function FloatingToolbarMenuContent({
  className,
  side,
  numbering = "none",
  sideOffset = 10,
  collisionPadding = 12,
  ...props
}: FloatingToolbarMenuContentProps) {
  const { placement } = use(FloatingToolbarContext)
  const resolvedSide = side ?? (placement === "top" ? "bottom" : "top")
  const context = useMemo(() => ({ side: resolvedSide, numbering, level: 1 as const }), [resolvedSide, numbering])

  return (
    <FloatingToolbarMenuContentContext value={context}>
      <MenuContent
        side={resolvedSide}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        data-numbering={numbering}
        className={cn(floatingToolbarMenuContentClasses, floatingToolbarPanelCounterClasses[1], className)}
        {...props}
      />
    </FloatingToolbarMenuContentContext>
  )
}
