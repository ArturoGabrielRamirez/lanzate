'use client'

import * as TooltipPrimitive from '@radix-ui/react-tooltip'


import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_TOOLTIP_ARROW_CLASSNAME,
  STOREFRONT_TOOLTIP_CLASSNAME,
} from '@/features/storefront/constants/storefront-ui.constants'

import type { ComponentProps } from 'react'

/**
 * Tooltip of the public store. It is the inverse of the store (its text color as background and
 * its background as text), so it reads on any theme; the app's tooltip took the app's primary
 * color, including its arrow.
 */

const StorefrontTooltipProvider = TooltipPrimitive.Provider
const StorefrontTooltip = TooltipPrimitive.Root
const StorefrontTooltipTrigger = TooltipPrimitive.Trigger

function StorefrontTooltipContent({
  className,
  sideOffset = 4,
  children,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="storefront-tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          'z-[150] w-fit origin-(--radix-tooltip-content-transform-origin) animate-in rounded-md px-3 py-1.5 text-xs text-balance fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2',
          STOREFRONT_TOOLTIP_CLASSNAME,
          className,
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow
          className={cn('z-[150] size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px]', STOREFRONT_TOOLTIP_ARROW_CLASSNAME)}
        />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { StorefrontTooltip, StorefrontTooltipContent, StorefrontTooltipProvider, StorefrontTooltipTrigger }
