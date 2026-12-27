import { type VariantProps } from "class-variance-authority"

import { type buttonVariants } from "@/features/global/components/button/button"

type ShadcnButtonSize = NonNullable<VariantProps<typeof buttonVariants>["size"]>

/**
 * `field` and `icon-field` are the controls of a filter row or toolbar: 36px like `lg` / `icon-lg`,
 * with the corner radius of the form fields (FIELD_RADIUS_CLASSNAME), so the search box, the
 * selects and the buttons of the row read as one set.
 */
export type ButtonSize = ShadcnButtonSize | "field" | "icon-field"

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    Omit<VariantProps<typeof buttonVariants>, "size"> {
    size?: ButtonSize | null
    asChild?: boolean
    startIcon?: React.ReactNode
    endIcon?: React.ReactNode
    isLoading?: boolean
    rounded?: boolean
    tooltip?: string
    noTooltip?: boolean
    canGlow?: boolean
    /** Single letter to display as a ShortcutBadge at the button's corner (inline mode only). */
    shortcutKey?: string
    /**
     * Hides the text label below the `md` breakpoint, leaving only the icon(s) visible.
     * With `size="field"` the button also becomes a 36x36 square there (like `icon-field`).
     */
    hideTextOnMobile?: boolean
    /**
     * Count shown in a small solid circle on the button's corner; nothing is drawn when it is 0.
     * It stays visible when the text is hidden. Always the solid `default` badge: the translucent
     * variants would let the button show through the number.
     */
    badge?: number
    /**
     * A small status dot on the button's corner (an icon button that also says how something is:
     * the connection in the POS bar). The button's `aria-label` must say the state in words too:
     * the dot is decoration for sighted users.
     */
    statusDot?: ButtonStatusDot
}

export type ButtonStatusDot = "success" | "warning" | "muted"