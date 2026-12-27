"use client"

import { MenuTrigger } from "@ui-sdk/react/menu"
import { ToolbarButton } from "@ui-sdk/react/toolbar"

// Import other registry components by exact file, not their folder's index.ts.

import type { FloatingToolbarMenuTriggerProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"
import { floatingToolbarControlClasses, floatingToolbarMenuTriggerClasses } from "@/features/global/components/floating-toolbar/floating-toolbar.variants"
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import { Button } from "@/features/global/components/floating-toolbar/primitives/button/button"

// ToolbarButton keeps the arrow-key focus, MenuTrigger opens the panel, the registry Button draws it.
export function FloatingToolbarMenuTrigger({ className, label, children, ...props }: FloatingToolbarMenuTriggerProps) {
  return (
    <ToolbarButton
      aria-label={label}
      render={
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              color="muted"
              padding="none"
              icon={<span aria-hidden="true" className="contents">{children}</span>}
              className={cn(floatingToolbarControlClasses, floatingToolbarMenuTriggerClasses, className)}
            />
          }
        />
      }
      {...props}
    />
  )
}
