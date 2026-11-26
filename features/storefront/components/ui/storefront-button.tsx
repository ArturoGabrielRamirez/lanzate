import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'

import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_BUTTON_STYLES,
  STOREFRONT_FOCUS_RING_CLASSNAME,
  STOREFRONT_HOVER_FILL_CLASSNAME,
  STOREFRONT_RADIUS_CLASSNAME,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontButtonProps } from '@/features/storefront/types/storefront-ui.types'

const CONTROL_CLASSNAME = `inline-flex items-center justify-center whitespace-nowrap text-sm font-medium ${STOREFRONT_RADIUS_CLASSNAME}`

const storefrontButtonVariants = cva(
  `group/button shrink-0 select-none outline-none transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 ${STOREFRONT_FOCUS_RING_CLASSNAME}`,
  {
    variants: {
      variant: {
        default: `${CONTROL_CLASSNAME} border border-transparent hover:opacity-90`,
        outline: `${CONTROL_CLASSNAME} border ${STOREFRONT_HOVER_FILL_CLASSNAME}`,
        ghost: `${CONTROL_CLASSNAME} border border-transparent ${STOREFRONT_HOVER_FILL_CLASSNAME}`,
        link: 'inline-flex items-center gap-1 text-sm underline underline-offset-4 transition-opacity hover:opacity-80',
        bare: 'active:scale-95',
      },
      size: {
        default: 'h-8 gap-1.5 px-2.5 [&_svg:not([class*=size-])]:size-4',
        sm: 'h-7 gap-1 px-2.5 text-[0.8rem] [&_svg:not([class*=size-])]:size-3.5',
        lg: 'h-9 gap-1.5 px-3 [&_svg:not([class*=size-])]:size-4',
        icon: 'size-8 [&_svg:not([class*=size-])]:size-4',
        'icon-sm': 'size-7 [&_svg:not([class*=size-])]:size-4',
        'icon-xs': 'size-6 [&_svg:not([class*=size-])]:size-3',
        none: '',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

/**
 * Button of the public store. `default` takes the store's primary color, `outline` and `ghost`
 * its text color; the corner radius is the store's (`--sf-radius`). The theme colors are inline
 * styles, so a `style` prop from the caller still wins over them.
 */
export function StorefrontButton({
  variant = 'default',
  size,
  asChild = false,
  isLoading = false,
  startIcon,
  endIcon,
  className,
  style,
  disabled,
  children,
  ...props
}: StorefrontButtonProps) {
  const resolvedSize = size ?? (variant === 'link' || variant === 'bare' ? 'none' : 'default')
  const commonProps = {
    'data-slot': 'storefront-button',
    'data-variant': variant,
    'data-size': resolvedSize,
    className: cn(storefrontButtonVariants({ variant, size: resolvedSize }), className),
    style: { ...STOREFRONT_BUTTON_STYLES[variant], ...style },
  }

  if (asChild) {
    return (
      <Slot {...commonProps} {...props}>
        {children}
      </Slot>
    )
  }

  return (
    // This is the storefront Button's own element (the primitive), so it is native on purpose
    <button {...commonProps} disabled={disabled || isLoading} aria-busy={isLoading || undefined} {...props}>
      {isLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : startIcon}
      {children}
      {endIcon}
    </button>
  )
}
