import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontListProps } from '@/features/storefront/types/storefront-ui.types'

/**
 * Bulleted or numbered list of the public store, in the store's text color (or the muted one).
 * Its items are plain `<li>`.
 */
export function StorefrontList({
  ordered = false,
  muted = false,
  plain = false,
  className,
  style,
  ...props
}: StorefrontListProps) {
  const Component = ordered ? 'ol' : 'ul'

  return (
    <Component
      data-slot="storefront-list"
      className={cn(
        'space-y-1 text-sm',
        plain ? 'list-none' : cn('pl-5', ordered ? 'list-decimal' : 'list-disc'),
        className,
      )}
      style={{ color: muted ? STOREFRONT_MUTED_TEXT_COLOR : STOREFRONT_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}
