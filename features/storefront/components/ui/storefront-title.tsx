import { cn } from '@/features/shadcn/utils/cn'
import { STOREFRONT_TEXT_COLOR } from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontTitleProps, StorefrontTitleSize } from '@/features/storefront/types/storefront-ui.types'

const SIZE_CLASSNAMES: Record<StorefrontTitleSize, string> = {
  lg: 'text-3xl mb-1',
  md: 'text-2xl',
  sm: 'text-xl',
  xs: 'text-lg',
}

const DEFAULT_ELEMENTS: Record<StorefrontTitleSize, 'h2' | 'h3' | 'h4' | 'h5'> = {
  lg: 'h2',
  md: 'h3',
  sm: 'h4',
  xs: 'h5',
}

/**
 * Heading of the public store, in the store's text color. Unlike the app's `Title`, it has no
 * bottom border or padding, so callers do not have to cancel them.
 */
export function StorefrontTitle({ size = 'md', as, className, style, ...props }: StorefrontTitleProps) {
  const Component = as ?? DEFAULT_ELEMENTS[size]

  return (
    <Component
      data-slot="storefront-title"
      className={cn('scroll-m-20 font-semibold tracking-tight first:mt-0', SIZE_CLASSNAMES[size], className)}
      style={{ color: STOREFRONT_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}
