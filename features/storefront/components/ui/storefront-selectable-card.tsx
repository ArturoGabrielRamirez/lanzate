
import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_FOCUS_RING_CLASSNAME,
  STOREFRONT_PRIMARY_COLOR,
  STOREFRONT_RADIUS_CLASSNAME,
  STOREFRONT_SELECTED_FILL_COLOR,
  STOREFRONT_SURFACE_STYLE,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontSelectableCardProps } from '@/features/storefront/types/storefront-ui.types'

import type { KeyboardEvent } from 'react'

/**
 * A row the buyer picks from (a branch, a payment method) or a plain row of the same look (an
 * order to claim). Interactive, it is a toggle: it takes the focus, answers to Enter and Space
 * and reports `aria-pressed`. The global `Item` it replaces was a bare `div` with `onClick`.
 */
export function StorefrontSelectableCard({
  selected = false,
  disabled = false,
  interactive = true,
  className,
  style,
  onClick,
  onKeyDown,
  children,
  ...props
}: StorefrontSelectableCardProps) {
  const isInteractive = interactive && !disabled

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    if (!isInteractive || event.defaultPrevented || event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.currentTarget.click()
    }
  }

  return (
    <div
      data-slot="storefront-selectable-card"
      data-selected={selected || undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-pressed={interactive ? selected : undefined}
      aria-disabled={interactive && disabled ? true : undefined}
      className={cn(
        'flex min-w-0 items-center gap-3 border p-3 outline-none transition-colors',
        STOREFRONT_RADIUS_CLASSNAME,
        STOREFRONT_FOCUS_RING_CLASSNAME,
        isInteractive && 'cursor-pointer select-none active:scale-[0.98]',
        interactive && disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      style={{
        ...STOREFRONT_SURFACE_STYLE,
        ...(selected ? { backgroundColor: STOREFRONT_SELECTED_FILL_COLOR, borderColor: STOREFRONT_PRIMARY_COLOR } : null),
        ...style,
      }}
      onClick={isInteractive ? onClick : undefined}
      onKeyDown={handleKeyDown}
      {...props}
    >
      {children}
    </div>
  )
}
