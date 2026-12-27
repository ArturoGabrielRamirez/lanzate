'use client'

import { Input } from '@/features/shadcn/components/ui/input'
import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_INPUT_FOCUS_CLASSNAME,
  STOREFRONT_PLACEHOLDER_CLASSNAME,
  STOREFRONT_RADIUS_CLASSNAME,
  STOREFRONT_SURFACE_STYLE,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontInputProps } from '@/features/storefront/types/storefront-ui.types'

/**
 * Plain text input of the public store (a search box, for example): the store's background, text
 * color, border and radius, and its primary color on focus. For a field inside a react-hook-form
 * form, with label and error, use `StorefrontInputField`.
 */
export function StorefrontInput({ className, style, ...props }: StorefrontInputProps) {
  return (
    <Input
      data-slot="storefront-input"
      className={cn(
        'shadow-none dark:bg-transparent',
        STOREFRONT_RADIUS_CLASSNAME,
        STOREFRONT_PLACEHOLDER_CLASSNAME,
        STOREFRONT_INPUT_FOCUS_CLASSNAME,
        className,
      )}
      style={{ ...STOREFRONT_SURFACE_STYLE, borderColor: STOREFRONT_FIELD_BORDER_COLOR, ...style }}
      {...props}
    />
  )
}
