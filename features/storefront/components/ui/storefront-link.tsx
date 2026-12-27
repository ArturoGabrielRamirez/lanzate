import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_HOVER_FILL_CLASSNAME,
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontLinkProps, StorefrontLinkVariant } from '@/features/storefront/types/storefront-ui.types'
import { Link } from '@/i18n/navigation'

const VARIANT_CLASSNAMES: Record<StorefrontLinkVariant, string> = {
  text: 'text-sm font-medium underline-offset-4 hover:underline',
  nav: `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${STOREFRONT_HOVER_FILL_CLASSNAME}`,
  plain: '',
}

/**
 * Link of the public store. It uses the locale-aware `Link` (or a plain `<a>` with `external`)
 * and paints with the store's text color. `plain` leaves the color to the surroundings, so the
 * caller can lay the link out itself.
 */
export function StorefrontLink({
  variant = 'text',
  muted = false,
  external = false,
  className,
  style,
  ...props
}: StorefrontLinkProps) {
  const color = variant === 'plain' ? undefined : muted ? STOREFRONT_MUTED_TEXT_COLOR : STOREFRONT_TEXT_COLOR
  const commonProps = {
    'data-slot': 'storefront-link',
    className: cn(VARIANT_CLASSNAMES[variant], className),
    style: { ...(color ? { color } : null), ...style },
  }

  if (external) {
    return <a {...commonProps} {...props} />
  }

  return <Link {...commonProps} {...props} />
}
