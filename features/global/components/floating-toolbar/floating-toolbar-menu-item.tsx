"use client"

import { MenuItem, MenuItemIcon } from "@ui-sdk/react/menu"
import { use } from "react"

// Import other registry components by exact file, not their folder's index.ts.

import { FloatingToolbarMenuContentContext } from "@/features/global/components/floating-toolbar/floating-toolbar.constants"
import type { FloatingToolbarMenuItemProps } from "@/features/global/components/floating-toolbar/floating-toolbar.types"
import {
  floatingToolbarItemNumberClasses,
  floatingToolbarMenuItemClasses,
  floatingToolbarMenuItemIconClasses,
  floatingToolbarMenuItemLabelClasses,
} from "@/features/global/components/floating-toolbar/floating-toolbar.variants"
import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import { Text } from "@/features/global/components/floating-toolbar/primitives/text/text"

export function FloatingToolbarMenuItem({ className, icon, children, ...props }: FloatingToolbarMenuItemProps) {
  const { numbering, level } = use(FloatingToolbarMenuContentContext)

  return (
    <MenuItem className={cn(floatingToolbarMenuItemClasses, floatingToolbarItemNumberClasses[level][numbering], className)} {...props}>
      {icon && <MenuItemIcon className={floatingToolbarMenuItemIconClasses}>{icon}</MenuItemIcon>}
      {/* `inherit`: the item colors its own states (highlighted, destructive). */}
      <Text render={<span />} size="sm" color="inherit" className={floatingToolbarMenuItemLabelClasses}>
        {children}
      </Text>
    </MenuItem>
  )
}
