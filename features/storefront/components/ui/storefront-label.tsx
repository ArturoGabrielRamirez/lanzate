'use client'

import { Label } from '@/features/shadcn/components/ui/label'
import { STOREFRONT_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontLabelProps } from '@/features/storefront/types/storefront-ui.types'

/** Label of a field of the public store, in the store's text color. */
export function StorefrontLabel({ style, ...props }: StorefrontLabelProps) {
  return <Label data-slot="storefront-label" style={{ color: STOREFRONT_TEXT_COLOR, ...style }} {...props} />
}
