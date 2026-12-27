"use client"

import { ToolbarSeparator } from "@ui-sdk/react/toolbar"


import type { FloatingToolbarSeparatorProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"
import { floatingToolbarSeparatorClasses } from "@/features/global/components/floating-toolbar/floating-toolbar.variants"
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"

export function FloatingToolbarSeparator({ className, ...props }: FloatingToolbarSeparatorProps) {
  return <ToolbarSeparator className={cn(floatingToolbarSeparatorClasses, className)} {...props} />
}
