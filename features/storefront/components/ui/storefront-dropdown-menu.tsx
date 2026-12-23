'use client'


import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu'
import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
  STOREFRONT_MENU_ITEM_CLASSNAME,
  STOREFRONT_SURFACE_CLASSNAME,
} from '@/features/storefront/constants/storefront-ui.constants'

import type { ComponentProps } from 'react'

/**
 * Menu of the public store (the account menu, the sort menu). The parts are shadcn's with the
 * store's colors on top: the list, its entries when focused, and the divider. A destructive entry
 * keeps its own red.
 */

const StorefrontDropdownMenu = DropdownMenu
const StorefrontDropdownMenuTrigger = DropdownMenuTrigger

function StorefrontDropdownMenuContent({ className, ...props }: ComponentProps<typeof DropdownMenuContent>) {
  return (
    <DropdownMenuContent
      data-slot="storefront-dropdown-menu-content"
      className={cn(STOREFRONT_SURFACE_CLASSNAME, STOREFRONT_HAIRLINE_BORDER_CLASSNAME, className)}
      {...props}
    />
  )
}

function StorefrontDropdownMenuItem({ className, ...props }: ComponentProps<typeof DropdownMenuItem>) {
  return (
    <DropdownMenuItem
      data-slot="storefront-dropdown-menu-item"
      className={cn(STOREFRONT_MENU_ITEM_CLASSNAME, className)}
      {...props}
    />
  )
}

function StorefrontDropdownMenuSeparator({ className, ...props }: ComponentProps<typeof DropdownMenuSeparator>) {
  return (
    <DropdownMenuSeparator
      data-slot="storefront-dropdown-menu-separator"
      className={cn('bg-[color-mix(in_srgb,var(--sf-text)_12%,transparent)]', className)}
      {...props}
    />
  )
}

export {
  StorefrontDropdownMenu,
  StorefrontDropdownMenuContent,
  StorefrontDropdownMenuItem,
  StorefrontDropdownMenuSeparator,
  StorefrontDropdownMenuTrigger,
}
