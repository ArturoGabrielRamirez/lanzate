"use client"

import { MenuItemIcon, MenuSubTrigger } from "@ui-sdk/react/menu"
import { ChevronRight } from "lucide-react"
import { use } from "react"

// Import other registry components by exact file, not their folder's index.ts.

import { FloatingToolbarMenuContentContext } from "@/features/global/components/floating-toolbar/floating-toolbar.constants"
import type { FloatingToolbarSubmenuTriggerProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"
import {
  floatingToolbarItemNumberClasses,
  floatingToolbarMenuItemClasses,
  floatingToolbarMenuItemIconClasses,
  floatingToolbarMenuItemLabelClasses,
  floatingToolbarSubmenuChevronClasses,
} from "@/features/global/components/floating-toolbar/floating-toolbar.variants"
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import { Text } from "@/features/global/components/floating-toolbar/primitives/text/text"

export function FloatingToolbarSubmenuTrigger({ className, icon, children, ...props }: FloatingToolbarSubmenuTriggerProps) {
  const { numbering, level } = use(FloatingToolbarMenuContentContext)

  return (
    <MenuSubTrigger className={cn(floatingToolbarMenuItemClasses, floatingToolbarItemNumberClasses[level][numbering], className)} {...props}>
      {icon && <MenuItemIcon className={floatingToolbarMenuItemIconClasses}>{icon}</MenuItemIcon>}
      <Text render={<span />} size="sm" color="inherit" className={floatingToolbarMenuItemLabelClasses}>
        {children}
      </Text>
      <ChevronRight aria-hidden="true" className={floatingToolbarSubmenuChevronClasses} />
    </MenuSubTrigger>
  )
}
