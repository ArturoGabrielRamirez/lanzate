'use client'

import { Checkbox } from '@/features/shadcn/components/ui/checkbox'
import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_CHECKED_CLASSNAME,
  STOREFRONT_FIELD_BORDER_CLASSNAME,
  STOREFRONT_FOCUS_RING_CLASSNAME,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontCheckboxProps } from '@/features/storefront/types/storefront-ui.types'

/**
 * Checkbox of the public store: a border in the store's text color and the store's primary
 * color when checked. It is Radix's checkbox, so `onCheckedChange` receives `true` or `false`
 * (or `'indeterminate'`), not a DOM event.
 */
export function StorefrontCheckbox({ className, ...props }: StorefrontCheckboxProps) {
  return (
    <Checkbox
      data-slot="storefront-checkbox"
      className={cn(
        'bg-transparent shadow-none dark:bg-transparent',
        STOREFRONT_FIELD_BORDER_CLASSNAME,
        STOREFRONT_CHECKED_CLASSNAME,
        STOREFRONT_FOCUS_RING_CLASSNAME,
        className,
      )}
      {...props}
    />
  )
}
