'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/features/shadcn/components/ui/select'
import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
  STOREFRONT_RADIUS_CLASSNAME,
  STOREFRONT_SURFACE_CLASSNAME,
  STOREFRONT_SURFACE_STYLE,
} from '@/features/storefront/constants/storefront-ui.constants'
import type {
  StorefrontSelectContentProps,
  StorefrontSelectItemProps,
  StorefrontSelectTriggerProps,
} from '@/features/storefront/types/storefront-ui.types'

/** Dropdown of the public store. `Select` and `SelectValue` are Radix's; the rest follow the store's theme. */
const StorefrontSelect = Select
const StorefrontSelectValue = SelectValue

function StorefrontSelectTrigger({ className, style, ...props }: StorefrontSelectTriggerProps) {
  return (
    <SelectTrigger
      data-slot="storefront-select-trigger"
      className={cn('shadow-none dark:bg-transparent dark:hover:bg-transparent', STOREFRONT_RADIUS_CLASSNAME, className)}
      style={{ ...STOREFRONT_SURFACE_STYLE, borderColor: STOREFRONT_FIELD_BORDER_COLOR, ...style }}
      {...props}
    />
  )
}

/** The list opens in a portal outside the store's wrapper, so it reads `--sf-*` from the root. */
function StorefrontSelectContent({ className, ...props }: StorefrontSelectContentProps) {
  return (
    <SelectContent
      data-slot="storefront-select-content"
      className={cn(STOREFRONT_SURFACE_CLASSNAME, STOREFRONT_HAIRLINE_BORDER_CLASSNAME, className)}
      {...props}
    />
  )
}

function StorefrontSelectItem({ className, ...props }: StorefrontSelectItemProps) {
  return (
    <SelectItem
      data-slot="storefront-select-item"
      className={cn(
        'focus:bg-[color-mix(in_srgb,var(--sf-text)_8%,transparent)] focus:text-[var(--sf-text)]',
        className,
      )}
      {...props}
    />
  )
}

export {
  StorefrontSelect,
  StorefrontSelectContent,
  StorefrontSelectItem,
  StorefrontSelectTrigger,
  StorefrontSelectValue,
}
