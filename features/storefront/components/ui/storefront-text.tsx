import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontTextProps, StorefrontTextSize } from '@/features/storefront/types/storefront-ui.types'

const SIZE_CLASSNAMES: Record<StorefrontTextSize, string> = {
  lg: 'text-lg font-semibold',
  base: 'leading-7 [&:not(:first-child)]:mt-6',
  sm: 'text-sm font-medium leading-none',
  xs: 'text-sm',
  '2xs': 'text-2xs',
}

/**
 * Text of the public store. Takes its color from the store's theme (`--sf-text`), or the
 * muted version of it with `muted`; the style prop still wins over both.
 */
export function StorefrontText({
  size = 'base',
  muted = false,
  as: Component = 'p',
  className,
  style,
  ...props
}: StorefrontTextProps) {
  return (
    <Component
      data-slot="storefront-text"
      className={cn(SIZE_CLASSNAMES[size], className)}
      style={{ color: muted ? STOREFRONT_MUTED_TEXT_COLOR : STOREFRONT_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}
