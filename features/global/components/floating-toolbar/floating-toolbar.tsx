"use client"

import { Toolbar } from "@ui-sdk/react/toolbar"
import { useMemo, useRef } from "react"


import { FloatingToolbarContext } from "@/features/global/components/floating-toolbar/floating-toolbar.constants"
import type { FloatingToolbarProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"
import {
  floatingToolbarClasses,
  floatingToolbarSurfaceClasses,
  floatingToolbarWrapperClasses,
} from "@/features/global/components/floating-toolbar/floating-toolbar.variants"
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import { useScrollEdges } from "@/features/global/components/floating-toolbar/use-scroll-edges"

export function FloatingToolbar({
  className,
  wrapperClassName,
  placement = "bottom",
  children,
  ...props
}: FloatingToolbarProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  useScrollEdges(scrollerRef)
  const context = useMemo(() => ({ placement }), [placement])

  return (
    <FloatingToolbarContext value={context}>
      <div data-slot="floating-toolbar-wrapper" data-placement={placement} className={cn(floatingToolbarWrapperClasses[placement], wrapperClassName)}>
        <div data-slot="floating-toolbar-surface" className={cn(floatingToolbarSurfaceClasses, className)}>
          <Toolbar ref={scrollerRef} data-placement={placement} className={floatingToolbarClasses} {...props}>
            {children}
          </Toolbar>
        </div>
      </div>
    </FloatingToolbarContext>
  )
}
