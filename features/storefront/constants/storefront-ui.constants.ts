import type {
  StorefrontBadgeVariant,
  StorefrontButtonVariant,
} from '@/features/storefront/types/storefront-ui.types'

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

/** Share of the text color kept for the border of fields and outline buttons (stronger than a hairline). */
export const STOREFRONT_FIELD_BORDER_PERCENT = 20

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
export const STOREFRONT_FIELD_BORDER_COLOR = mixStorefrontText(STOREFRONT_FIELD_BORDER_PERCENT)

/**
 * Tailwind classes for states that cannot be inline styles (hover, focus, checked). They are
 * written out in full, and not built from the percentages above, so Tailwind can find them.
 * The `color:` hint tells tailwind-merge the value is a color and not a width.
 */
export const STOREFRONT_HOVER_FILL_CLASSNAME = 'hover:bg-[color-mix(in_srgb,var(--sf-text)_8%,transparent)]'
export const STOREFRONT_FOCUS_RING_CLASSNAME =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--sf-primary)]'
export const STOREFRONT_FIELD_BORDER_CLASSNAME = 'border-[color:color-mix(in_srgb,var(--sf-text)_20%,transparent)]'
export const STOREFRONT_HAIRLINE_BORDER_CLASSNAME = 'border-[color:color-mix(in_srgb,var(--sf-text)_12%,transparent)]'
export const STOREFRONT_HOVER_HAIRLINE_BORDER_CLASSNAME =
  'hover:border-[color:color-mix(in_srgb,var(--sf-text)_12%,transparent)]'
/** Fill of a selected card: a little of the primary color over the store's background. */
export const STOREFRONT_SELECTED_FILL_COLOR = 'color-mix(in srgb, var(--sf-primary) 6%, var(--sf-bg))'
export const STOREFRONT_PLACEHOLDER_CLASSNAME = 'placeholder:text-[color:color-mix(in_srgb,var(--sf-text)_50%,transparent)]'
export const STOREFRONT_INPUT_FOCUS_CLASSNAME =
  'focus-visible:border-[color:var(--sf-primary)] focus-visible:ring-[color:color-mix(in_srgb,var(--sf-primary)_50%,transparent)]'
/** Focus and press fills of a menu entry. The `default` variant only, so a destructive entry keeps its own red. */
export const STOREFRONT_MENU_ITEM_CLASSNAME =
  'data-[variant=default]:focus:bg-[color-mix(in_srgb,var(--sf-text)_8%,transparent)] data-[variant=default]:focus:text-[var(--sf-text)]'
export const STOREFRONT_PRESS_FILL_CLASSNAME = 'active:bg-[color-mix(in_srgb,var(--sf-text)_8%,transparent)]'

/** A tooltip is the inverse of the store: its text color as background and its background as text. */
export const STOREFRONT_TOOLTIP_CLASSNAME = 'bg-[var(--sf-text)] text-[var(--sf-bg)]'
export const STOREFRONT_TOOLTIP_ARROW_CLASSNAME = 'bg-[var(--sf-text)] fill-[var(--sf-text)]'

/** Dim layer behind a dialog, a sheet or a drawer. Neutral on purpose: it covers the whole page. */
export const STOREFRONT_OVERLAY_CLASSNAME = 'fixed inset-0 z-50 bg-black/70 backdrop-blur-xs'

export const STOREFRONT_SURFACE_CLASSNAME = 'bg-[var(--sf-bg)] text-[var(--sf-text)]'
export const STOREFRONT_CHECKED_CLASSNAME =
  'data-[state=checked]:border-[color:var(--sf-primary)] data-[state=checked]:bg-[var(--sf-primary)] data-[state=checked]:text-[color:var(--sf-primary-foreground,white)] dark:data-[state=checked]:bg-[var(--sf-primary)]'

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

/** Colors of each button variant that come from the store's theme (hover is in the component). */
export const STOREFRONT_BUTTON_STYLES: Record<StorefrontButtonVariant, CSSProperties> = {
  default: {
    backgroundColor: STOREFRONT_PRIMARY_COLOR,
    borderColor: 'transparent',
    color: STOREFRONT_PRIMARY_FOREGROUND_COLOR,
  },
  outline: {
    borderColor: STOREFRONT_FIELD_BORDER_COLOR,
    color: STOREFRONT_TEXT_COLOR,
  },
  ghost: {
    color: STOREFRONT_TEXT_COLOR,
  },
  link: {
    color: STOREFRONT_MUTED_TEXT_COLOR,
  },
  bare: {},
}

/** Primary color with some transparency; `percent` is how much of the store's primary color stays. */
export function mixStorefrontPrimary(percent: number): string {
  return `color-mix(in srgb, var(--sf-primary) ${percent}%, transparent)`
}

export const STOREFRONT_ACCENT_BORDER_COLOR = mixStorefrontPrimary(30)
export const STOREFRONT_SELECTED_RING_COLOR = mixStorefrontPrimary(20)

/** Inline colors of each element of a store's rendered markdown (see storefront-markdown.tsx). */
export const STOREFRONT_MARKDOWN_STYLES = {
  heading: { color: STOREFRONT_TEXT_COLOR },
  headingRule: { color: STOREFRONT_TEXT_COLOR, borderColor: STOREFRONT_BORDER_COLOR },
  body: { color: STOREFRONT_MUTED_TEXT_COLOR },
  strong: { color: STOREFRONT_TEXT_COLOR },
  link: { color: STOREFRONT_PRIMARY_COLOR },
  quote: { color: STOREFRONT_MUTED_TEXT_COLOR, borderLeftColor: STOREFRONT_ACCENT_BORDER_COLOR },
  code: { backgroundColor: STOREFRONT_SOFT_FILL_COLOR, color: STOREFRONT_TEXT_COLOR },
  rule: { borderColor: STOREFRONT_BORDER_COLOR },
  tableHead: {
    backgroundColor: STOREFRONT_SOFT_FILL_COLOR,
    borderColor: STOREFRONT_BORDER_COLOR,
    color: STOREFRONT_TEXT_COLOR,
  },
  tableCell: { borderColor: STOREFRONT_BORDER_COLOR, color: STOREFRONT_MUTED_TEXT_COLOR },
} satisfies Record<string, CSSProperties>
