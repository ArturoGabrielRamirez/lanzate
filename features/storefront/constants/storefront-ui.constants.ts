import type { StorefrontBadgeVariant } from '@/features/storefront/types/storefront-ui.types'

import type { CSSProperties } from 'react'


/**
 * Theme tokens of the public store's own components (`components/ui/`).
 *
 * Every color a Storefront* component paints comes from the store's `--sf-*` variables
 * (set by StorefrontLayout / StorefrontThemeVars), never from the app's palette. The values
 * live here, once, so the store's final look is changed in this file and not in each component.
 */

/** Share of the text color kept for secondary text. It used to be copied 14 times (60 %) with 70 % in the footer. */
export const STOREFRONT_MUTED_TEXT_PERCENT = 60

/** Share of the text color kept for borders and dividers (hairlines). */
export const STOREFRONT_BORDER_PERCENT = 12

/** Share of the text color kept for soft fills (skeletons, secondary badges). */
export const STOREFRONT_SOFT_FILL_PERCENT = 10

export const STOREFRONT_TEXT_COLOR = 'var(--sf-text)'
export const STOREFRONT_BACKGROUND_COLOR = 'var(--sf-bg)'
export const STOREFRONT_PRIMARY_COLOR = 'var(--sf-primary)'
export const STOREFRONT_PRIMARY_FOREGROUND_COLOR = 'var(--sf-primary-foreground, white)'

/** Text color with some transparency; `percent` is how much of the store's text color stays. */
export function mixStorefrontText(percent: number): string {
  return `color-mix(in srgb, var(--sf-text) ${percent}%, transparent)`
}

export const STOREFRONT_MUTED_TEXT_COLOR = mixStorefrontText(STOREFRONT_MUTED_TEXT_PERCENT)
export const STOREFRONT_BORDER_COLOR = mixStorefrontText(STOREFRONT_BORDER_PERCENT)
export const STOREFRONT_SOFT_FILL_COLOR = mixStorefrontText(STOREFRONT_SOFT_FILL_PERCENT)

/** Corner radius chosen in the store's appearance settings; the fallback is `rounded-xl`. */
export const STOREFRONT_RADIUS_CLASSNAME = 'rounded-[var(--sf-radius,0.75rem)]'

export const STOREFRONT_MUTED_TEXT_STYLE: CSSProperties = { color: STOREFRONT_MUTED_TEXT_COLOR }

export const STOREFRONT_BORDER_STYLE: CSSProperties = { borderColor: STOREFRONT_BORDER_COLOR }

/** Background, border and text color of a surface (card, panel) of the store. */
export const STOREFRONT_SURFACE_STYLE: CSSProperties = {
  backgroundColor: STOREFRONT_BACKGROUND_COLOR,
  borderColor: STOREFRONT_BORDER_COLOR,
  color: STOREFRONT_TEXT_COLOR,
}

/**
 * Colors of each badge variant that come from the store's theme. `destructive` and `success`
 * are status colors and are painted by classes (see storefront-badge.tsx), not by the theme.
 */
export const STOREFRONT_BADGE_STYLES: Record<StorefrontBadgeVariant, CSSProperties> = {
  default: {
    backgroundColor: STOREFRONT_PRIMARY_COLOR,
    borderColor: 'transparent',
    color: STOREFRONT_PRIMARY_FOREGROUND_COLOR,
  },
  secondary: {
    backgroundColor: STOREFRONT_SOFT_FILL_COLOR,
    borderColor: 'transparent',
    color: STOREFRONT_TEXT_COLOR,
  },
  outline: {
    borderColor: STOREFRONT_BORDER_COLOR,
    color: STOREFRONT_TEXT_COLOR,
  },
  destructive: {},
  success: {},
}
