import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_MUTED_TEXT_STYLE,
  STOREFRONT_RADIUS_CLASSNAME,
  STOREFRONT_SURFACE_STYLE,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontCardProps } from '@/features/storefront/types/storefront-ui.types'

/**
 * Surface of the public store: the store's background, a hairline border and its corner radius
 * (`--sf-radius`). It replaces both shadcn's `Card` and the app's `BaseCard` in the store, so
 * every card follows the radius chosen in the store's appearance settings.
 */
function StorefrontCard({ className, style, ...props }: StorefrontCardProps) {
  return (
    <div
      data-slot="storefront-card"
      className={cn('flex flex-col gap-6 border py-6 shadow-sm', STOREFRONT_RADIUS_CLASSNAME, className)}
      style={{ ...STOREFRONT_SURFACE_STYLE, ...style }}
      {...props}
    />
  )
}

function StorefrontCardHeader({ className, ...props }: StorefrontCardProps) {
  return (
    <div
      data-slot="storefront-card-header"
      className={cn(
        '@container/storefront-card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=storefront-card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6',
        className,
      )}
      {...props}
    />
  )
}

function StorefrontCardTitle({ className, ...props }: StorefrontCardProps) {
  return <div data-slot="storefront-card-title" className={cn('leading-none font-semibold', className)} {...props} />
}

function StorefrontCardDescription({ className, style, ...props }: StorefrontCardProps) {
  return (
    <div
      data-slot="storefront-card-description"
      className={cn('text-sm', className)}
      style={{ ...STOREFRONT_MUTED_TEXT_STYLE, ...style }}
      {...props}
    />
  )
}

function StorefrontCardAction({ className, ...props }: StorefrontCardProps) {
  return (
    <div
      data-slot="storefront-card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  )
}

function StorefrontCardContent({ className, ...props }: StorefrontCardProps) {
  return <div data-slot="storefront-card-content" className={cn('px-6', className)} {...props} />
}

function StorefrontCardFooter({ className, ...props }: StorefrontCardProps) {
  return (
    <div
      data-slot="storefront-card-footer"
      className={cn('flex items-center px-6 [.border-t]:pt-6', className)}
      {...props}
    />
  )
}

export {
  StorefrontCard,
  StorefrontCardAction,
  StorefrontCardContent,
  StorefrontCardDescription,
  StorefrontCardFooter,
  StorefrontCardHeader,
  StorefrontCardTitle,
}
