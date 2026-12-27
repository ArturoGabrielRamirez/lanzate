'use client'

import { Separator } from '@/features/shadcn/components/ui/separator'
import { STOREFRONT_BORDER_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontSeparatorProps } from '@/features/storefront/types/storefront-ui.types'

/** Divider line in the store's border color (the app's `bg-border` is not used). */
export function StorefrontSeparator({ style, ...props }: StorefrontSeparatorProps) {
  return (
    <Separator
      data-slot="storefront-separator"
      style={{ backgroundColor: STOREFRONT_BORDER_COLOR, ...style }}
      {...props}
    />
  )
}
