import { cn } from '@/features/shadcn/utils/cn'
import { STOREFRONT_SOFT_FILL_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontSkeletonProps } from '@/features/storefront/types/storefront-ui.types'

/** Placeholder block while something loads, tinted with the store's text color. */
export function StorefrontSkeleton({ className, style, ...props }: StorefrontSkeletonProps) {
  return (
    <div
      data-slot="storefront-skeleton"
      className={cn('animate-pulse rounded-md', className)}
      style={{ backgroundColor: STOREFRONT_SOFT_FILL_COLOR, ...style }}
      {...props}
    />
  )
}
