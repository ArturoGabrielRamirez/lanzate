import { cva } from 'class-variance-authority'

import { cn } from '@/features/shadcn/utils/cn'
import { STOREFRONT_BADGE_STYLES } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontBadgeProps } from '@/features/storefront/types/storefront-ui.types'

const storefrontBadgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        // Colors of these three come from the store's theme (STOREFRONT_BADGE_STYLES).
        default: '',
        secondary: '',
        outline: '',
        // Status colors, the same in every store.
        destructive: 'border-transparent bg-destructive text-white',
        success: 'border-transparent bg-emerald-600 text-white',
      },
      size: {
        sm: 'px-1.5 py-0.5 text-2xs',
        md: 'px-2 py-0.5 text-xs',
      },
    },
    defaultVariants: { variant: 'default', size: 'md' },
  },
)

/** Small label of the public store (status, counter). */
export function StorefrontBadge({ variant = 'default', size = 'md', className, style, ...props }: StorefrontBadgeProps) {
  return (
    <span
      data-slot="storefront-badge"
      className={cn(storefrontBadgeVariants({ variant, size }), className)}
      style={{ ...STOREFRONT_BADGE_STYLES[variant], ...style }}
      {...props}
    />
  )
}
